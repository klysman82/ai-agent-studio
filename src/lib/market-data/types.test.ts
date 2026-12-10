import { describe, expect, it } from "vitest";
import { isMarketDataFresh, validateCandles, type MarketCandle } from "@/lib/market-data/types";

const validCandles: MarketCandle[] = [
  { time: 1_700_000_000_000, open: 1.08, high: 1.09, low: 1.07, close: 1.085, volume: null },
  { time: 1_700_000_060_000, open: 1.085, high: 1.095, low: 1.08, close: 1.09, volume: 120 },
];

describe("NEXUS normalized market data", () => {
  it("accepts valid chronological candles and unavailable volume", () => {
    expect(validateCandles(validCandles)).toEqual([]);
  });

  it("rejects invalid OHLC relationships", () => {
    const issues = validateCandles([
      { time: 1_700_000_000_000, open: 1.08, high: 1.07, low: 1.06, close: 1.085, volume: 1 },
    ]);
    expect(issues).toContain("Candle 0: máxima inconsistente.");
  });

  it("rejects duplicate or descending timestamps", () => {
    const issues = validateCandles([validCandles[1]!, validCandles[0]!,]);
    expect(issues.some((issue) => issue.includes("fora de ordem"))).toBe(true);
  });

  it("rejects non-finite prices and negative volume", () => {
    const issues = validateCandles([
      { time: 1_700_000_000_000, open: Number.NaN, high: 1.1, low: 1.0, close: 1.05, volume: -1 },
    ]);
    expect(issues).toContain("Candle 0: contém valores não numéricos.");
    expect(issues).toContain("Candle 0: volume inválido.");
  });

  it("marks freshness only within the configured age", () => {
    const now = 1_700_000_060_000;
    expect(isMarketDataFresh(now - 30_000, now, 60_000)).toBe(true);
    expect(isMarketDataFresh(now - 90_000, now, 60_000)).toBe(false);
    expect(isMarketDataFresh(now + 1, now, 60_000)).toBe(false);
  });
});
