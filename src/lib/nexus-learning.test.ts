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
    expect(result.observedTargetRate).toBe(0.5);
    expect(result.state).toBe("observed");
    expect(canProposeValidation(result)).toBe(false);
  });

  it("does not treat ambiguous outcomes as wins", () => {
    const samples: PatternSample[] = [
      { patternKey: "setup-a", outcome: "target_hit" },
      { patternKey: "setup-a", outcome: "ambiguous" },
      { patternKey: "setup-a", outcome: "unavailable" },
    ];
    const result = summarizePattern("setup-a", samples);
    expect(result.targetHits).toBe(1);
    expect(result.unresolved).toBe(2);
    expect(result.observedTargetRate).toBe(1);
  });

  it("requires at least 30 observations before a validation proposal", () => {
    const samples: PatternSample[] = Array.from({ length: 30 }, (_, index) => ({
      patternKey: "setup-b",
      outcome: index % 2 === 0 ? "target_hit" : "invalidation_hit",
    }));
    const result = summarizePattern("setup-b", samples);
    expect(result.state).toBe("recurring_candidate");
    expect(canProposeValidation(result)).toBe(true);
  });
});
