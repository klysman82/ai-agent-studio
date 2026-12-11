import { describe, expect, it } from "vitest";
import { analyzeMultiTimeframe, type MultiTimeframeInput } from "@/lib/nexus-multitimeframe";
import type { TechnicalAnalysis } from "@/lib/nexus-technical";

function analysis(marketStructure: TechnicalAnalysis["marketStructure"]): TechnicalAnalysis {
  return {
    indicators: [{ time: 1, sma20: 1, ema20: 1, rsi14: 55, atr14: 0.01 }],
    swings: [],
    levels: [],
    trendlines: [],
    marketStructure,
    warnings: [],
  };
}

function inputs(structures: TechnicalAnalysis["marketStructure"][]): MultiTimeframeInput[] {
  return (["H4", "H1", "M15", "M5"] as const).map((timeframe, index) => ({
    timeframe,
    analysis: analysis(structures[index]!),
    candleCount: 100,
  }));
}

describe("NEXUS multi-timeframe analysis", () => {
  it("identifies full bullish alignment without creating a trade signal", () => {
    const result = analyzeMultiTimeframe(inputs(["uptrend", "uptrend", "uptrend", "uptrend"]));
    expect(result.macroBias).toBe("bullish");
    expect(result.microBias).toBe("bullish");
    expect(result.overallBias).toBe("bullish");
    expect(result.alignedTimeframes).toBe(4);
    expect(result.decision).toBe("AGUARDAR");
  });

  it("marks disagreement between higher and lower timeframes as mixed", () => {
    const result = analyzeMultiTimeframe(inputs(["uptrend", "uptrend", "downtrend", "downtrend"]));
    expect(result.macroBias).toBe("bullish");
    expect(result.microBias).toBe("bearish");
    expect(result.overallBias).toBe("mixed");
    expect(result.alignedTimeframes).toBe(0);
    expect(result.warnings.some((warning) => warning.includes("divergentes"))).toBe(true);
  });

  it("refuses to infer a bias when a required timeframe is missing", () => {
    const result = analyzeMultiTimeframe(inputs(["uptrend", "uptrend", "uptrend", "uptrend"]).filter((item) => item.timeframe !== "M5"));
    expect(result.overallBias).toBe("insufficient");
    expect(result.decision).toBe("AGUARDAR");
    expect(result.warnings.some((warning) => warning.includes("M5"))).toBe(true);
  });

  it("does not treat range/transition as bullish or bearish", () => {
    const result = analyzeMultiTimeframe(inputs(["uptrend", "range_or_transition", "uptrend", "uptrend"]));
    expect(result.macroBias).toBe("mixed");
    expect(result.overallBias).toBe("mixed");
  });
});
