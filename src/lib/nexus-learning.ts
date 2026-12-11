import type { MarketCandle, MarketDataQuality } from "@/lib/market-data/types";

export type TradeDecision = "BUY" | "SELL" | "AGUARDAR";
export type Outcome = "target_hit" | "invalidation_hit" | "neither" | "ambiguous" | "unavailable";

export interface MarketDataSnapshot {
  symbol: string;
  timeframe: string;
  providerId: string;
  providerName: string;
  quality: MarketDataQuality;
  fetchedAt: number;
  dataTimestamp: number;
  warnings: string[];
  candles: MarketCandle[];
}


export interface EvidenceItem {
  id: string;
  kind: "user_input" | "market_fact" | "calculation" | "retrieved_reference" | "interpretation" | "unknown";
  label: string;
  detail: string;
  source?: string;
  timeframe?: string;
  timestamp?: string;
  page?: number;
  supports?: TradeDecision[];
}

export interface AuditableAnalysis {
  symbol: string;
  decision: TradeDecision;
  rationale: string;
  timeframes: string[];
  evidence: EvidenceItem[];
  opposingEvidence: EvidenceItem[];
  limitations: string[];
  engineVersion: string;
  rulesetVersion: string;
  marketDataSnapshot?: MarketDataSnapshot;
  marketDataSnapshots?: MarketDataSnapshot[];
}

export function buildMarketEvidenceSnapshot(input: Pick<AuditableAnalysis, "evidence" | "marketDataSnapshot" | "marketDataSnapshots">) {
  return {
    reportType: "auditable" as const,
    evidence: input.evidence,
    marketDataSnapshot: input.marketDataSnapshot ?? null,
    marketDataSnapshots: input.marketDataSnapshots ?? [],
  };
}

export interface PatternSample {
  patternKey: string;
  outcome: Outcome;
}

export interface PatternStats {
  patternKey: string;
  sampleSize: number;
  resolvedSampleSize: number;
  targetHits: number;
  invalidations: number;
  neither: number;
  unresolved: number;
  observedTargetRate: number | null;
  state: "observed" | "recurring_candidate" | "under_validation";
  warning: string;
}

/** Create a report section from evidence actually supplied to the engine. */
export function buildAnalysisExplanation(input: AuditableAnalysis) {
  const kinds: EvidenceItem["kind"][] = [
    "user_input", "market_fact", "calculation", "retrieved_reference", "interpretation", "unknown",
  ];
  return {
    ...input,
    evidenceByType: Object.fromEntries(
      kinds.map((kind) => [kind, input.evidence.filter((item) => item.kind === kind)]),
    ) as Record<EvidenceItem["kind"], EvidenceItem[]>,
    generatedAt: new Date().toISOString(),
    auditIntegrity: "snapshot",
  };
}

/**
 * Descriptive stats only. Only resolved target/invalidation/neither outcomes enter the
 * rate and validation threshold. Ambiguous/unavailable remain unresolved;
 * 'neither' is a resolved outcome but is not counted as a target hit.
 */
export function summarizePattern(patternKey: string, samples: PatternSample[]): PatternStats {
  const relevant = samples.filter((sample) => sample.patternKey === patternKey);
  const targetHits = relevant.filter((sample) => sample.outcome === "target_hit").length;
  const invalidations = relevant.filter((sample) => sample.outcome === "invalidation_hit").length;
  const neither = relevant.filter((sample) => sample.outcome === "neither").length;
  const resolvedSampleSize = targetHits + invalidations + neither;
  const unresolved = relevant.length - resolvedSampleSize;
  return {
    patternKey,
    sampleSize: relevant.length,
    resolvedSampleSize,
    targetHits,
    invalidations,
    neither,
    unresolved,
    observedTargetRate: resolvedSampleSize ? targetHits / resolvedSampleSize : null,
    state: resolvedSampleSize >= 30 ? "recurring_candidate" : "observed",
    warning: "Taxa descritiva apenas entre resultados resolvidos; não é previsão. Exige custos, contexto comparável e validação fora da amostra.",
  };
}

export function canProposeValidation(stats: PatternStats, minimumSamples = 30): boolean {
  return Number.isInteger(minimumSamples) && minimumSamples > 0 &&
    stats.resolvedSampleSize >= minimumSamples && stats.observedTargetRate !== null;
}
