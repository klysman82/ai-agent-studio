import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { NexusAuthGate } from "@/components/nexus/NexusAuthGate";
import { BookOpen, FileText, LoaderCircle, ShieldCheck, UploadCloud } from "lucide-react";
import { listKnowledgeDocuments, uploadKnowledgeDocument } from "@/lib/nexus-library";

export const Route = createFileRoute("/knowledge")({ component: KnowledgePage });

type DocumentRow = {
  id: string; title: string; original_name: string; status: string;
  mime_type: string; byte_size: number; page_count: number | null; extraction_error: string | null; created_at: string;
};

function KnowledgePage() {
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    setLoading(true);
    try {
      const rows = await listKnowledgeDocuments();
      setDocuments((rows ?? []) as DocumentRow[]);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar a biblioteca.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, []);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true); setMessage("");
    try {
      const result = await uploadKnowledgeDocument(file);
      if (result.processingError) {
        setMessage("Arquivo armazenado, mas o processamento não foi concluído: " + result.processingError);
      } else if (result.status === "ready") {
        setMessage("Arquivo enviado e texto extraído. Os trechos já estão privados na biblioteca.");
      } else if (result.status === "failed") {
        setMessage("Arquivo armazenado, mas não foi possível extrair o texto: " + (result.processingError ?? "formato ainda não suportado."));
      } else {
        setMessage("Arquivo armazenado com segurança. O processamento ainda está aguardando.");
      }
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha no envio.");
    } finally { setUploading(false); event.target.value = ""; }
  }

  const formatSize = (bytes: number) => bytes < 1024 * 1024
    ? Math.round(bytes / 1024) + " KB" : (bytes / 1024 / 1024).toFixed(1) + " MB";

  return <NexusAuthGate><main className="min-h-screen bg-background px-5 py-8 text-foreground md:px-10">
    <div className="mx-auto max-w-5xl space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div><div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary"><BookOpen size={16}/> NEXUS KNOWLEDGE</div>
          <h1 className="text-3xl font-semibold tracking-tight">Biblioteca de conhecimento</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Envie livros, PDFs e materiais técnicos para compor a base privada de consulta do NEXUS.</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
          {uploading ? <LoaderCircle className="animate-spin" size={17}/> : <UploadCloud size={17}/>}
          {uploading ? "Enviando..." : "Enviar arquivo"}
          <input className="sr-only" type="file" accept=".pdf,.txt,.md,.csv,.docx,.xlsx,.png,.jpg,.jpeg,.webp" disabled={uploading} onChange={handleFile}/>
        </label>
      </header>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
        <ShieldCheck className="mt-0.5 shrink-0 text-primary" size={20}/>
        <div><b className="text-sm">Armazenamento privado</b><p className="mt-1 text-sm text-muted-foreground">Os arquivos ficam em bucket privado, separados por usuário. Não envie documentos protegidos por direitos autorais sem autorização. Limite de extração: 20 MB por arquivo (o armazenamento privado aceita até 50 MB).</p></div>
      </div>

      {message && <p role="status" className="rounded-lg border border-border p-3 text-sm">{message}</p>}

      <section className="rounded-xl border border-border bg-card">
        <div className="border-b border-border p-5"><h2 className="font-semibold">Documentos enviados</h2><p className="mt-1 text-sm text-muted-foreground">PDF, DOCX, XLSX, CSV, TXT, Markdown e imagens.</p></div>
        {loading ? <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" size={17}/> Carregando...</div>
          : documents.length === 0 ? <div className="p-10 text-center"><FileText className="mx-auto mb-3 text-muted-foreground" size={28}/><b>Nenhum documento ainda</b><p className="mt-1 text-sm text-muted-foreground">Envie seu primeiro material para iniciar sua biblioteca.</p></div>
          : <ul className="divide-y divide-border">{documents.map((doc) => <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3"><FileText className="text-primary" size={20}/><div><b className="text-sm">{doc.title}</b><p className="text-xs text-muted-foreground">{doc.original_name} · {formatSize(doc.byte_size)}</p></div></div>
            <div className="text-right"><span className="rounded-full border border-border px-3 py-1 text-xs">{doc.status === "queued" ? "Na fila" : doc.status === "processing" ? "Processando" : doc.status === "ready" ? "Texto extraído" : doc.status === "failed" ? "Falha na extração" : doc.status}</span>{doc.extraction_error && <p className="mt-1 max-w-xs text-xs text-destructive">{doc.extraction_error}</p>}</div>
          </li>)}</ul>}
      </section>
      <p className="text-xs text-muted-foreground">Extração disponível para PDF com texto, TXT, Markdown e CSV. PDFs digitalizados ainda precisam de OCR; DOCX, XLSX e imagens permanecem armazenados, mas aguardam processadores próprios. Os trechos são indexados sem embeddings ou serviços de IA pagos.</p>
    </div>
  </main></NexusAuthGate>;
}
