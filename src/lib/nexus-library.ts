import { nexusSupabase } from "@/integrations/supabase/nexusClient";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuditableAnalysis, Outcome } from "@/lib/nexus-learning";
import { buildMarketEvidenceSnapshot, summarizePattern, type PatternSample } from "@/lib/nexus-learning";
import { indicatorSourceCode, validateCustomIndicatorDefinition, type CustomIndicatorDefinition, type CustomIndicatorRecord } from "@/lib/nexus-indicators";
import { validateAnnotationContext, validateChartAnnotation, type ChartAnnotation, type ChartAnnotationRecord } from "@/lib/nexus-annotations";
import type { NexusMarketAlert } from "@/lib/nexus-market-alerts";
import type { MarketTimeframe } from "@/lib/market-data/types";

const db = nexusSupabase as unknown as SupabaseClient;
const BUCKET = "nexus-private-library";
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "txt", "md", "csv", "docx", "xlsx"]);
const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

function extensionOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

async function requireUser() {
  const { data, error } = await db.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Entre na conta externa do NEXUS em /audit ou /knowledge antes de salvar análises ou usar a biblioteca.");
  return data.user;
}

export async function listKnowledgeDocuments() {
  await requireUser();
  const { data, error } = await db
    .from("nexus_knowledge_documents")
    .select("id,title,original_name,mime_type,byte_size,status,page_count,version,extraction_error,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

/** Uploads into a private bucket and records metadata. Extraction is queued for a worker. */
export async function uploadKnowledgeDocument(file: File) {
  const user = await requireUser();
  const extension = extensionOf(file.name);
  if (!ALLOWED_EXTENSIONS.has(extension)) throw new Error("Formato não permitido.");
  if (!file.size || file.size > MAX_FILE_BYTES) throw new Error("O arquivo deve ter até 20 MB para processamento.");
  const mimeType = MIME_TYPES[extension]!;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = user.id + "/" + crypto.randomUUID() + "-" + safeName;
  const { error: uploadError } = await db.storage.from(BUCKET).upload(storagePath, file, {
    contentType: mimeType,
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { data, error } = await db.from("nexus_knowledge_documents").insert({
    user_id: user.id,
    title: file.name.replace(/\.[^.]+$/, ""),
    original_name: file.name,
    storage_path: storagePath,
    mime_type: mimeType,
    byte_size: file.size,
    status: "queued",
  }).select("id,title,original_name,status,created_at").single();

  if (error) {
    await db.storage.from(BUCKET).remove([storagePath]);
    throw error;
  }
  const { data: processed, error: processingError } = await db.functions.invoke("nexus-process-document", {
    body: { documentId: data.id },
  });
  if (processingError) {
    const { data: latest } = await db.from("nexus_knowledge_documents")
      .select("status,extraction_error").eq("id", data.id).maybeSingle();
    return {
      ...data,
      status: latest?.status ?? data.status,
      processingError: latest?.extraction_error ?? processingError.message,
    };
  }
  return { ...data, status: processed?.status ?? data.status, processingError: null };
}

export async function createAnalysisSnapshot(input: AuditableAnalysis) {
  const user = await requireUser();
  const explanation = {
    evidence: input.evidence,
    opposingEvidence: input.opposingEvidence,
    rationale: input.rationale,
    limitations: input.limitations,
  };
  const { data, error } = await db.from("nexus_analysis_runs").insert({
    user_id: user.id,
    symbol: input.symbol,
    timeframe_context: input.timeframes,
    market_evidence: buildMarketEvidenceSnapshot({ evidence: explanation.evidence, ...(input.marketDataSnapshot ? { marketDataSnapshot: input.marketDataSnapshot } : {}), ...(input.marketDataSnapshots ? { marketDataSnapshots: input.marketDataSnapshots } : {}) }),
    knowledge_evidence: input.evidence.filter((item) => item.kind === "retrieved_reference"),
    methodology: [],
    findings: input.evidence,
    opposing_evidence: input.opposingEvidence,
    decision: input.decision,
    decision_rationale: input.rationale,
    limitations: input.limitations,
    engine_version: input.engineVersion,
    ruleset_version: input.rulesetVersion,
  }).select("id,created_at").single();
  if (error) throw error;
  return data;
}

export async function recordAnalysisOutcome(input: {
  analysisId: string;
  reviewHorizon: string;
  outcome: Outcome;
  notes?: string;
}) {
  const user = await requireUser();
  const { data, error } = await db.from("nexus_analysis_outcomes").insert({
    analysis_id: input.analysisId,
    user_id: user.id,
    review_horizon: input.reviewHorizon,
    outcome: input.outcome,
    outcome_source: "manual",
    is_verified: false,
    notes: input.notes ?? null,
  }).select().single();
  if (error) throw error;
  return data;
}

export async function listAnalysisHistory() {
  await requireUser();
  const { data, error } = await db.from("nexus_analysis_runs")
    .select("id,symbol,decision,decision_rationale,created_at,engine_version,ruleset_version,market_evidence,nexus_analysis_outcomes(outcome,outcome_source,is_verified,review_horizon,reviewed_at)")
    .order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return data;
}

export async function recordPatternObservation(input: {
  analysisId: string;
  patternKey: string;
  features: Record<string, unknown>;
}) {
  const user = await requireUser();
  const { data, error } = await db.from("nexus_pattern_observations").insert({
    analysis_id: input.analysisId,
    user_id: user.id,
    pattern_key: input.patternKey,
    features: input.features,
    state: "observed",
  }).select().single();
  if (error) throw error;
  return data;
}

export async function getPatternLearningSummary() {
  await requireUser();
  const { data, error } = await db.from("nexus_pattern_observations").select("pattern_key,outcome").not("outcome", "is", null);
  if (error) throw error;
  const groups = new Map<string, PatternSample[]>();
  for (const row of data ?? []) {
    const samples = groups.get(row.pattern_key) ?? [];
    if (row.outcome) samples.push({ patternKey: row.pattern_key, outcome: row.outcome as Outcome });
    groups.set(row.pattern_key, samples);
  }
  return Array.from(groups.entries()).map(([patternKey, samples]) => summarizePattern(patternKey, samples));
}

export async function createLearningProposal(input: {
  patternKey: string;
  sampleSize: number;
  evidenceSummary: Record<string, unknown>;
  proposedChange: Record<string, unknown>;
}) {
  const user = await requireUser();
  if (input.sampleSize < 30) throw new Error("São necessárias pelo menos 30 observações para abrir uma proposta de validação.");
  const { data, error } = await db.from("nexus_learning_proposals").insert({
    user_id: user.id,
    pattern_key: input.patternKey,
    sample_size: input.sampleSize,
    evidence_summary: input.evidenceSummary,
    proposed_change: input.proposedChange,
    validation_status: "proposed",
  }).select().single();
  if (error) throw error;
  return data;
}


export type KnowledgeSearchResult = {
  passage_id: string;
  document_id: string;
  document_title: string;
  original_name: string;
  page_number: number | null;
  passage_text: string;
  rank: number;
};

/** Retrieves only the signed-in user's ready passages using PostgreSQL full-text search. */
export async function searchKnowledgePassages(query: string, limit = 5): Promise<KnowledgeSearchResult[]> {
  await requireUser();
  const normalizedQuery = query.trim();
  if (normalizedQuery.length < 2) return [];
  if (normalizedQuery.length > 500) throw new Error("A consulta deve ter no máximo 500 caracteres.");
  const safeLimit = Number.isInteger(limit) ? Math.min(20, Math.max(1, limit)) : 5;
  const { data, error } = await db.rpc("nexus_search_knowledge", {
    search_query: normalizedQuery,
    result_limit: safeLimit,
  });
  if (error) throw error;
  return (data ?? []) as KnowledgeSearchResult[];
}


export async function listCustomIndicators(): Promise<CustomIndicatorRecord[]> {
  const { data: userData, error: userError } = await nexusSupabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Entre na sua conta NEXUS para consultar seus indicadores.");
  const { data, error } = await db
    .from("nexus_indicators")
    .select("id,name,version,source_code,manifest,validation_status,created_at")
    .eq("user_id", userData.user.id)
    .eq("validation_status", "validated")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...row,
    manifest: validateCustomIndicatorDefinition(row.manifest),
    validation_status: "validated" as const,
  })) as CustomIndicatorRecord[];
}

export async function createCustomIndicator(
  name: string,
  definition: CustomIndicatorDefinition,
): Promise<CustomIndicatorRecord> {
  const normalizedName = name.trim();
  if (!normalizedName || normalizedName.length > 60) {
    throw new Error("O nome do indicador deve ter entre 1 e 60 caracteres.");
  }
  const manifest = validateCustomIndicatorDefinition(definition);
  const { data: userData, error: userError } = await nexusSupabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Entre na sua conta NEXUS para salvar indicadores.");
  const { data, error } = await db
    .from("nexus_indicators")
    .insert({
      user_id: userData.user.id,
      name: normalizedName,
      version: "1.0.0",
      source_code: indicatorSourceCode(manifest),
      manifest,
      validation_status: "validated",
    })
    .select("id,name,version,source_code,manifest,validation_status,created_at")
    .single();
  if (error) throw error;
  return {
    ...data,
    manifest: validateCustomIndicatorDefinition(data.manifest),
    validation_status: "validated",
  } as CustomIndicatorRecord;
}

export async function deleteCustomIndicator(indicatorId: string): Promise<void> {
  const { data: userData, error: userError } = await nexusSupabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Entre na sua conta NEXUS para remover indicadores.");
  const { error } = await db
    .from("nexus_indicators")
    .delete()
    .eq("id", indicatorId)
    .eq("user_id", userData.user.id);
  if (error) throw error;
}


export async function listChartAnnotations(symbol: string, timeframe: string): Promise<ChartAnnotationRecord[]> {
  const context = validateAnnotationContext(symbol, timeframe);
  const user = await requireUser();
  const { data, error } = await db
    .from("nexus_chart_annotations")
    .select("id,symbol,timeframe,annotation,source,created_at,updated_at")
    .eq("user_id", user.id)
    .eq("symbol", context.symbol)
    .eq("timeframe", context.timeframe)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...row,
    annotation: validateChartAnnotation(row.annotation),
    source: row.source === "system" ? "system" as const : "manual" as const,
    timeframe: context.timeframe,
  })) as ChartAnnotationRecord[];
}

export async function createChartAnnotation(
  symbol: string,
  timeframe: string,
  annotation: ChartAnnotation,
): Promise<ChartAnnotationRecord> {
  const context = validateAnnotationContext(symbol, timeframe);
  const normalizedAnnotation = validateChartAnnotation(annotation);
  const user = await requireUser();
  const { data, error } = await db
    .from("nexus_chart_annotations")
    .insert({
      user_id: user.id,
      symbol: context.symbol,
      timeframe: context.timeframe,
      annotation: normalizedAnnotation,
      source: "manual",
    })
    .select("id,symbol,timeframe,annotation,source,created_at,updated_at")
    .single();
  if (error) throw error;
  return {
    ...data,
    annotation: validateChartAnnotation(data.annotation),
    source: "manual",
    timeframe: context.timeframe,
  } as ChartAnnotationRecord;
}

export async function deleteChartAnnotation(annotationId: string): Promise<void> {
  const user = await requireUser();
  const { error } = await db
    .from("nexus_chart_annotations")
    .delete()
    .eq("id", annotationId)
    .eq("user_id", user.id);
  if (error) throw error;
}


export type NexusMarketAlertRecord = {
  id: string;
  symbol: string;
  timeframe: MarketTimeframe;
  candle_time: string;
  detected_at: string;
  kind: NexusMarketAlert["kind"];
  direction: NexusMarketAlert["direction"];
  title: string;
  rationale: string;
  close: number;
  indicator_value: number;
  provider: "biquote-indicative";
  quality: "unknown";
  disclaimer: string;
  created_at: string;
};

/** Stores immutable, owner-scoped alert events; database uniqueness prevents duplicates. */
export async function saveMarketAlerts(alerts: NexusMarketAlert[]): Promise<NexusMarketAlertRecord[]> {
  if (alerts.length > 20) throw new Error("O lote de alertas excede o limite permitido.");
  const user = await requireUser();
  const saved: NexusMarketAlertRecord[] = [];
  for (const alert of alerts) {
    const { data, error } = await db.from("nexus_alerts").insert({
      user_id: user.id,
      symbol: alert.symbol,
      timeframe: alert.timeframe,
      candle_time: new Date(alert.candleTime).toISOString(),
      detected_at: new Date(alert.detectedAt).toISOString(),
      kind: alert.kind,
      direction: alert.direction,
      title: alert.title,
      rationale: alert.rationale,
      close: alert.close,
      indicator_value: alert.indicatorValue,
      provider: alert.provider,
      quality: alert.quality,
      disclaimer: alert.disclaimer,
    }).select("id,symbol,timeframe,candle_time,detected_at,kind,direction,title,rationale,close,indicator_value,provider,quality,disclaimer,created_at").single();
    if (error) {
      if (error.code === "23505") continue;
      throw error;
    }
    if (data) saved.push(data as NexusMarketAlertRecord);
  }
  return saved;
}

/** RLS remains the authority; explicit filters also keep queries narrowly scoped. */
export async function listMarketAlerts(symbol: string, timeframe: string): Promise<NexusMarketAlertRecord[]> {
  const context = validateAnnotationContext(symbol, timeframe);
  await requireUser();
  const { data, error } = await db.from("nexus_alerts")
    .select("id,symbol,timeframe,candle_time,detected_at,kind,direction,title,rationale,close,indicator_value,provider,quality,disclaimer,created_at")
    .eq("symbol", context.symbol)
    .eq("timeframe", context.timeframe)
    .order("detected_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as NexusMarketAlertRecord[];
}
