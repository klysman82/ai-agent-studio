import { describe, expect, it } from "vitest";
import { buildMarketEvidenceSnapshot, canProposeValidation, summarizePattern, type PatternSample } from "./nexus-learning";

describe("NEXUS pattern learning", () => {
  it("keeps small samples as observations", () => {
    const samples: PatternSample[] = [
      { patternKey: "EURUSD:H1:CHOCH", outcome: "target_hit" },
      { patternKey: "EURUSD:H1:CHOCH", outcome: "invalidation_hit" },
    ];
    const result = summarizePattern("EURUSD:H1:CHOCH", samples);
    expect(result.sampleSize).toBe(2);
    expect(result.resolvedSampleSize).toBe(2);
    expect(result.observedTargetRate).toBe(0.5);
    expect(result.state).toBe("observed");
    expect(canProposeValidation(result)).toBe(false);
  });

  it("counts neither as resolved but keeps ambiguous and unavailable unresolved", () => {
    const samples: PatternSample[] = [
      { patternKey: "setup-a", outcome: "target_hit" },
      { patternKey: "setup-a", outcome: "ambiguous" },
      { patternKey: "setup-a", outcome: "unavailable" },
      { patternKey: "setup-a", outcome: "neither" },
    ];
    const result = summarizePattern("setup-a", samples);
    expect(result.targetHits).toBe(1);
    expect(result.resolvedSampleSize).toBe(2);
    expect(result.neither).toBe(1);
    expect(result.unresolved).toBe(2);
    expect(result.observedTargetRate).toBe(0.5);
    expect(canProposeValidation(result)).toBe(false);
  });

  it("does not allow 30 total observations with fewer than 30 resolved outcomes", () => {
    const samples: PatternSample[] = [
      ...Array.from({ length: 1 }, () => ({ patternKey: "setup-b", outcome: "target_hit" as const })),
      ...Array.from({ length: 29 }, () => ({ patternKey: "setup-b", outcome: "ambiguous" as const })),
    ];
    const result = summarizePattern("setup-b", samples);
    expect(result.sampleSize).toBe(30);
    expect(result.resolvedSampleSize).toBe(1);
    expect(result.state).toBe("observed");
    expect(canProposeValidation(result)).toBe(false);
  });

  it("requires at least 30 resolved outcomes before a validation proposal", () => {
    const samples: PatternSample[] = Array.from({ length: 30 }, (_, index) => ({
      patternKey: "setup-c",
      outcome: index % 2 === 0 ? "target_hit" : "invalidation_hit",
    }));
    const result = summarizePattern("setup-c", samples);
    expect(result.resolvedSampleSize).toBe(30);
    expect(result.state).toBe("recurring_candidate");
    expect(canProposeValidation(result)).toBe(true);
  });

  it("rejects invalid minimum thresholds", () => {
    const result = summarizePattern("setup-d", []);
    expect(canProposeValidation(result, 0)).toBe(false);
    expect(canProposeValidation(result, -1)).toBe(false);
    expect(canProposeValidation(result, 1.5)).toBe(false);
  });
});


describe("NEXUS market evidence snapshots", () => {
  it("preserves the exact provider metadata and OHLC candles for reproducibility", () => {
    const candles = [
      { time: 1_700_000_000_000, open: 1.1, high: 1.2, low: 1.0, close: 1.15, volume: null },
      { time: 1_700_000_060_000, open: 1.15, high: 1.25, low: 1.1, close: 1.2, volume: null },
    ];
    const snapshot = {
      symbol: "EURUSD",
      timeframe: "H1",
      providerId: "biquote-indicative",
      providerName: "biquote (feed indicativo de terceiros)",
      quality: "unknown" as const,
      fetchedAt: 1_700_000_100_000,
      dataTimestamp: candles[1]!.time,
      warnings: ["Fonte indicativa; confirme com a corretora."],
      candles,
    };
    const evidence = buildMarketEvidenceSnapshot({
      evidence: [{ id: "feed", kind: "market_fact", label: "Feed", detail: "2 candles", source: "biquote" }],
      marketDataSnapshot: snapshot,
    });
    expect(evidence.reportType).toBe("auditable");
    expect(evidence.marketDataSnapshot).toEqual(snapshot);
    expect(evidence.marketDataSnapshot?.candles).toHaveLength(2);
    const multi = buildMarketEvidenceSnapshot({ evidence: [], marketDataSnapshots: [snapshot, { ...snapshot, timeframe: "M15" }] });
    expect(multi.marketDataSnapshots).toHaveLength(2);
    expect(multi.marketDataSnapshots[1]?.timeframe).toBe("M15");
  });

  it("marks missing market data explicitly instead of inventing a snapshot", () => {
    const evidence = buildMarketEvidenceSnapshot({ evidence: [] });
    expect(evidence.marketDataSnapshot).toBeNull();
  });
});
