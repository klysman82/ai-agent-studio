import { describe, expect, it } from "vitest";
import { canProposeValidation, summarizePattern, type PatternSample } from "./nexus-learning";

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
