import type { MarketTimeframe } from "@/lib/market-data/types";
import type { TechnicalAnalysis } from "@/lib/nexus-technical";

export type MultiTimeframeBias = "bullish" | "bearish" | "mixed" | "insufficient";

export type MultiTimeframeInput = {
  timeframe: MarketTimeframe;
  analysis: TechnicalAnalysis;
  candleCount: number;
};

export type MultiTimeframeRow = {
  timeframe: MarketTimeframe;
  structure: TechnicalAnalysis["marketStructure"];
  bias: "bullish" | "bearish" | "neutral";
  candleCount: number;
  rsi14: number | null;
  atr14: number | null;
};

export type MultiTimeframeAnalysis = {
  macroBias: MultiTimeframeBias;
  microBias: MultiTimeframeBias;
  overallBias: MultiTimeframeBias;
  alignedTimeframes: number;
  rows: MultiTimeframeRow[];
  warnings: string[];
  decision: "AGUARDAR";
};

const REQUIRED_TIMEFRAMES: MarketTimeframe[] = ["H4", "H1", "M15", "M5"];

function direction(structure: TechnicalAnalysis["marketStructure"]): MultiTimeframeRow["bias"] {
  if (structure === "uptrend") return "bullish";
  if (structure === "downtrend") return "bearish";
  return "neutral";
}

function combineBias(values: MultiTimeframeRow["bias"][]): MultiTimeframeBias {
  if (values.length === 0 || values.every((value) => value === "neutral")) return "insufficient";
  if (values.every((value) => value === "bullish")) return "bullish";
  if (values.every((value) => value === "bearish")) return "bearish";
  return "mixed";
}

/**
 * Deterministic H4/H1 context + M15/M5 alignment.
 * It deliberately never creates a BUY/SELL signal; data quality and broker validation remain external.
 */
export function analyzeMultiTimeframe(inputs: MultiTimeframeInput[]): MultiTimeframeAnalysis {
  const byTimeframe = new Map<MarketTimeframe, MultiTimeframeInput>(inputs.map((input) => [input.timeframe, input] as const));
  const rows = REQUIRED_TIMEFRAMES.flatMap((timeframe) => {
    const input = byTimeframe.get(timeframe);
    if (!input) return [];
    const latest = input.analysis.indicators[input.analysis.indicators.length - 1];
    return [{
      timeframe,
      structure: input.analysis.marketStructure,
      bias: direction(input.analysis.marketStructure),
      candleCount: input.candleCount,
      rsi14: latest?.rsi14 ?? null,
      atr14: latest?.atr14 ?? null,
    }];
  });
  const warnings: string[] = [];
  const missing = REQUIRED_TIMEFRAMES.filter((timeframe) => !byTimeframe.has(timeframe));
  if (missing.length) warnings.push("Períodos ausentes: " + missing.join(", ") + ".");
  for (const row of rows) {
    if (row.candleCount < 20) warnings.push(row.timeframe + ": menos de 20 candles; parte dos indicadores está indisponível.");
    if (row.bias === "neutral") warnings.push(row.timeframe + ": estrutura em faixa/transição ou dados insuficientes.");
  }

  const rowByTimeframe = new Map<MarketTimeframe, MultiTimeframeRow>(rows.map((row) => [row.timeframe, row] as const));
  const macroRows = (["H4", "H1"] as const).map((timeframe) => rowByTimeframe.get(timeframe)?.bias ?? "neutral");
  const microRows = (["M15", "M5"] as const).map((timeframe) => rowByTimeframe.get(timeframe)?.bias ?? "neutral");
  const macroBias = missing.some((timeframe) => timeframe === "H4" || timeframe === "H1")
    ? "insufficient" : combineBias(macroRows);
  const microBias = missing.some((timeframe) => timeframe === "M15" || timeframe === "M5")
    ? "insufficient" : combineBias(microRows);
  const overallBias: MultiTimeframeBias = macroBias === "insufficient" || microBias === "insufficient"
    ? "insufficient"
    : macroBias === microBias && macroBias !== "mixed" ? macroBias : "mixed";
  const alignedTimeframes = overallBias === "bullish" || overallBias === "bearish"
    ? rows.filter((row) => row.bias === overallBias).length
    : 0;

  if (overallBias === "mixed") warnings.push("Timeframes divergentes: não há alinhamento completo entre contexto e gatilho.");
  if (overallBias === "insufficient") warnings.push("Dados insuficientes para avaliar o alinhamento multi-timeframe.");
  warnings.push("A leitura multi-timeframe é descritiva. A decisão permanece AGUARDAR até confirmação independente, avaliação de risco e validação do preço na corretora.");

  return { macroBias, microBias, overallBias, alignedTimeframes, rows, warnings, decision: "AGUARDAR" };
}
