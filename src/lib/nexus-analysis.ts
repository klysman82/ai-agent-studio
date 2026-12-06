export type ConfluenceChecklist = {
  trend: boolean;
  structure: boolean;
  liquidity: boolean;
  zone: boolean;
  trigger: boolean;
  volume: boolean;
};

export type AnalysisStatus = "strong" | "watch" | "wait";

export type ConfluenceEvaluation = {
  count: number;
  total: number;
  status: AnalysisStatus;
  essentialConfirmed: boolean;
  missingEssentials: string[];
  summary: string;
};

/**
 * NEXUS first-pass rules engine.
 * It evaluates only user-confirmed checklist evidence; it does not ingest
 * market prices, generate entries, or predict price direction.
 */
export function evaluateConfluences(checklist: ConfluenceChecklist): ConfluenceEvaluation {
  const count = Object.values(checklist).filter(Boolean).length;
  const essentials: Array<[keyof ConfluenceChecklist, string]> = [
    ["trend", "alinhamento de tendência H4/H1"],
    ["structure", "confirmação estrutural BOS/CHOCH/MSS"],
    ["trigger", "gatilho de execução M5/M1"],
  ];
  const missingEssentials = essentials
    .filter(([key]) => !checklist[key])
    .map(([, label]) => label);
  const essentialConfirmed = missingEssentials.length === 0;

  let status: AnalysisStatus = "wait";
  let summary = "Confluência insuficiente. A orientação do motor é AGUARDAR e preservar capital.";

  if (count >= 5 && essentialConfirmed) {
    status = "strong";
    summary = "Checklist com confluência elevada. Ainda exige validação do gráfico, contexto, custos e risco antes de qualquer decisão.";
  } else if (count >= 3 && essentialConfirmed) {
    status = "watch";
    summary = "Confluência parcial. Manter em observação; não tratar como sinal de entrada.";
  }

  return {
    count,
    total: 6,
    status,
    essentialConfirmed,
    missingEssentials,
    summary,
  };
}
