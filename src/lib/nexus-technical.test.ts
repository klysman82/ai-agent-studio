import { describe, expect, it } from "vitest";
import {
  analyzeTechnicalMarket,
  averageTrueRange,
  detectPriceLevels,
  detectSwingPoints,
  exponentialMovingAverage,
  relativeStrengthIndex,
  simpleMovingAverage,
} from "@/lib/nexus-technical";
import type { MarketCandle } from "@/lib/market-data/types";

function risingCandles(): MarketCandle[] {
  const highs = [2, 3, 4, 5, 4, 3.5, 4, 5, 6, 5, 4.5, 5, 7, 6, 5, 6, 6.5, 6];
  const lows = [1, 1.5, 2, 3, 2.5, 2, 2.8, 3, 4, 3.5, 3, 4, 5, 4, 3.8, 4.5, 5, 4.7];
  return highs.map((high, index) => ({
    time: 1_700_000_000_000 + index * 60_000,
    open: lows[index]! + 0.2,
    high,
    low: lows[index]!,
    close: lows[index]! + 0.5,
    volume: null,
  }));
}

describe("NEXUS technical analysis", () => {
  it("calculates SMA and EMA with null warm-up periods", () => {
    expect(simpleMovingAverage([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]);
    expect(exponentialMovingAverage([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]);
  });

  it("calculates RSI without dividing by zero on a rising series", () => {
    const result = relativeStrengthIndex(Array.from({ length: 16 }, (_, index) => index + 1), 14);
    expect(result[13]).toBeNull();
    expect(result[14]).toBe(100);
    expect(result[15]).toBe(100);
  });

  it("calculates ATR from true range, including gaps", () => {
    const candles: MarketCandle[] = [
      { time: 1, open: 10, high: 12, low: 9, close: 11, volume: null },
      { time: 2, open: 14, high: 15, low: 13, close: 14, volume: null },
      { time: 3, open: 14, high: 16, low: 13, close: 15, volume: null },
    ];
    const atr = averageTrueRange(candles, 2);
    expect(atr[0]).toBeNull();
    expect(atr[1]).toBe(3.5);
    expect(atr[2]).toBe(3.25);
  });

  it("detects swing highs/lows and a higher-high/higher-low structure", () => {
    const candles = risingCandles();
    const swings = detectSwingPoints(candles, 3);
    expect(swings.some((point) => point.kind === "high" && point.price === 7)).toBe(true);
    expect(swings.some((point) => point.kind === "low" && point.price === 2)).toBe(true);
    expect(analyzeTechnicalMarket(candles).marketStructure).toBe("uptrend");
  });

  it("groups repeated swing prices into support/resistance zones", () => {
    const levels = detectPriceLevels([
      { index: 1, time: 1, price: 1.1, kind: "low" },
      { index: 3, time: 3, price: 1.1005, kind: "low" },
      { index: 5, time: 5, price: 1.2, kind: "high" },
      { index: 7, time: 7, price: 1.2005, kind: "high" },
    ], 0.1, 2);
    expect(levels).toHaveLength(2);
    expect(levels.every((level) => level.touches === 2)).toBe(true);
    expect(levels.some((level) => level.kind === "support")).toBe(true);
    expect(levels.some((level) => level.kind === "resistance")).toBe(true);
  });

  it("rejects invalid OHLC data rather than repairing it", () => {
    const candles = risingCandles();
    candles[2] = { ...candles[2]!, high: 0.5 };
    expect(() => analyzeTechnicalMarket(candles)).toThrow("Série OHLC inválida");
  });

  it("rejects invalid indicator periods", () => {
    expect(() => simpleMovingAverage([1, 2], 1)).toThrow();
    expect(() => exponentialMovingAverage([1, 2], 0)).toThrow();
  });
});
