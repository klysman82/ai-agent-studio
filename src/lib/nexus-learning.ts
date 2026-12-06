export type TradeDecision = "BUY" | "SELL" | "AGUARDAR";
export type Outcome = "target_hit" | "invalidation_hit" | "neither" | "ambiguous" | "unavailable";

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
}

export interface PatternSample {
  patternKey: string;
  outcome: Outcome;
}

export interface PatternStats {
  patternKey: string;
  sampleSize: number;
  targetHits: number;
  invalidations: number;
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
 * Descriptive stats only. This deliberately does not promote a pattern to a
 * trading rule: validation needs out-of-sample data, costs and owner approval.
 */
export function summarizePattern(patternKey: string, samples: PatternSample[]): PatternStats {
  const relevant = samples.filter((sample) => sample.patternKey === patternKey);
  const targetHits = relevant.filter((sample) => sample.outcome === "target_hit").length;
  const invalidations = relevant.filter((sample) => sample.outcome === "invalidation_hit").length;
  const unresolved = relevant.length - targetHits - invalidations;
  const resolved = targetHits + invalidations;
  return {
    patternKey,
    sampleSize: relevant.length,
    targetHits,
    invalidations,
    unresolved,
    observedTargetRate: resolved ? targetHits / resolved : null,
    state: relevant.length >= 30 ? "recurring_candidate" : "observed",
    warning: "Taxa descritiva, não previsão. Exige custos, contexto comparável e validação fora da amostra.",
  };
}

export function canProposeValidation(stats: PatternStats, minimumSamples = 30): boolean {
  return stats.sampleSize >= minimumSamples && stats.observedTargetRate !== null;
}
