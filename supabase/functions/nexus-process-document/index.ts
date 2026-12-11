import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { chunkText, extractDocument, sha256Hex } from "./parser.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
const BUCKET = "nexus-private-library";

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response(405, { error: "Método não permitido." });

  const authorization = request.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return response(401, { error: "Sessão não informada." });

  let documentId = "";
  try {
    const payload = await request.json();
    documentId = typeof payload.documentId === "string" ? payload.documentId : "";
  } catch {
    return response(400, { error: "Corpo JSON inválido." });
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(documentId)) {
    return response(400, { error: "Identificador de documento inválido." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error("Configuração obrigatória do Supabase ausente.");
    return response(500, { error: "Serviço de processamento não configurado." });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return response(401, { error: "Sessão inválida ou expirada." });

  const { data: claimed, error: claimError } = await admin
    .from("nexus_knowledge_documents")
    .update({ status: "processing", extraction_error: null })
    .eq("id", documentId)
    .eq("user_id", authData.user.id)
    .in("status", ["queued", "failed"])
    .select("id,user_id,original_name,mime_type,byte_size,storage_path")
    .maybeSingle();

  if (claimError) {
    console.error("Falha ao reservar documento para processamento.", claimError.message);
    return response(500, { error: "Não foi possível iniciar o processamento." });
  }
  if (!claimed) return response(409, { error: "Documento inexistente, em processamento ou sem permissão." });

  try {
    if (Number(claimed.byte_size) > MAX_DOWNLOAD_BYTES) {
      throw new Error("O processamento aceita arquivos de até 20 MB. O limite de armazenamento continua sendo 50 MB.");
    }
    const { data: file, error: downloadError } = await admin.storage.from(BUCKET).download(claimed.storage_path);
    if (downloadError || !file) throw new Error("Não foi possível recuperar o arquivo privado.");
    if (file.size !== Number(claimed.byte_size) || file.size > MAX_DOWNLOAD_BYTES) {
      throw new Error("O tamanho do arquivo não corresponde ao cadastro ou excede o limite.");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentHash = await sha256Hex(bytes);
    const extracted = await extractDocument(claimed.original_name, claimed.mime_type, bytes);
    const passages = extracted.pageTexts
      ? extracted.pageTexts.flatMap((pageText, pageIndex) =>
          chunkText(pageText).map((passage) => ({ passage, pageNumber: pageIndex + 1 })))
      : chunkText(extracted.text).map((passage) => ({ passage, pageNumber: null }));
    if (!passages.length) throw new Error("Nenhum trecho utilizável foi extraído.");

    const { error: clearError } = await admin.from("nexus_knowledge_passages")
      .delete().eq("document_id", claimed.id).eq("user_id", claimed.user_id);
    if (clearError) throw new Error("Não foi possível preparar a indexação do documento.");

    for (let offset = 0; offset < passages.length; offset += 100) {
      const batch = passages.slice(offset, offset + 100).map((item, index) => ({
        document_id: claimed.id,
        user_id: claimed.user_id,
        passage_text: item.passage,
        page_number: item.pageNumber,
        metadata: { chunk_index: offset + index, extraction: "text-v1" },
      }));
      const { error } = await admin.from("nexus_knowledge_passages").insert(batch);
      if (error) throw new Error("Falha ao salvar os trechos extraídos.");
    }

    const { error: finishError } = await admin.from("nexus_knowledge_documents").update({
      status: "ready",
      content_hash: contentHash,
      page_count: extracted.pageCount,
      extraction_error: null,
      updated_at: new Date().toISOString(),
    }).eq("id", claimed.id).eq("user_id", claimed.user_id).eq("status", "processing");
    if (finishError) throw new Error("Os trechos foram salvos, mas não foi possível concluir o documento.");

    return response(200, { documentId: claimed.id, status: "ready", passages: passages.length, pageCount: extracted.pageCount });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha inesperada na extração.";
    await admin.from("nexus_knowledge_documents").update({
      status: "failed",
      extraction_error: message.slice(0, 500),
      updated_at: new Date().toISOString(),
    }).eq("id", claimed.id).eq("user_id", claimed.user_id).eq("status", "processing");
    return response(422, { documentId: claimed.id, status: "failed", error: message });
  }
});
