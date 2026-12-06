import { describe, expect, it } from "vitest";
import { calculatePositionSize } from "@/lib/nexus-risk";

describe("NEXUS position sizing", () => {
  it("calculates risk amount and lots from valid account-currency pip value", () => {
    expect(
      calculatePositionSize({
        balance: 100,
        riskPercent: 1,
        stopPips: 20,
        pipValuePerLot: 10,
      }),
    ).toEqual({ riskAmount: 1, lots: 0.005 });
  });

  it.each([
    { balance: 0, riskPercent: 1, stopPips: 20, pipValuePerLot: 10 },
    { balance: -100, riskPercent: 1, stopPips: 20, pipValuePerLot: 10 },
    { balance: 100, riskPercent: 0, stopPips: 20, pipValuePerLot: 10 },
    { balance: 100, riskPercent: 100.01, stopPips: 20, pipValuePerLot: 10 },
    { balance: 100, riskPercent: 1, stopPips: 0, pipValuePerLot: 10 },
    { balance: 100, riskPercent: 1, stopPips: 20, pipValuePerLot: 0 },
    { balance: Number.POSITIVE_INFINITY, riskPercent: 1, stopPips: 20, pipValuePerLot: 10 },
    { balance: Number.NaN, riskPercent: 1, stopPips: 20, pipValuePerLot: 10 },
  ])("rejects invalid inputs: $balance / $riskPercent / $stopPips / $pipValuePerLot", (input) => {
    expect(calculatePositionSize(input)).toBeNull();
  });

  it("rejects arithmetic overflow", () => {
    expect(
      calculatePositionSize({
        balance: Number.MAX_VALUE,
        riskPercent: 100,
        stopPips: Number.MIN_VALUE,
        pipValuePerLot: Number.MIN_VALUE,
      }),
    ).toBeNull();
  });
});
