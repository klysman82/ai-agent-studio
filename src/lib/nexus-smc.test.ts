import { describe, expect, it } from "vitest";
import { analyzeSmartMoneyConcepts } from "@/lib/nexus-smc";
import type { MarketCandle } from "@/lib/market-data/types";

function candle(time: number, open: number, high: number, low: number, close: number): MarketCandle {
  return { time, open, high, low, close, volume: null };
}

describe("NEXUS Smart Money Concepts heuristics", () => {
  it("detects bullish fair value gaps and tracks later mitigation", () => {
    const candles = [
      candle(1, 9.2, 10, 9, 9.5),
      candle(2, 10.5, 11, 10.2, 10.8),
      candle(3, 12.2, 13, 12, 12.6),
      candle(4, 12.4, 12.8, 11.5, 11.8),
    ];
    const result = analyzeSmartMoneyConcepts(candles, 1);
    expect(result.fairValueGaps.some((zone) => zone.direction === "bullish" && zone.low === 10 && zone.high === 12)).toBe(true);
    expect(result.fairValueGaps.some((zone) => zone.status === "mitigated" || zone.status === "filled")).toBe(true);
  });

  it("detects bearish fair value gaps", () => {
    const candles = [
      candle(1, 10.5, 11, 10, 10.5),
      candle(2, 9.8, 10.2, 9.5, 9.7),
      candle(3, 7.8, 8, 7, 7.4),
    ];
    const result = analyzeSmartMoneyConcepts(candles, 1);
    expect(result.fairValueGaps.some((zone) => zone.direction === "bearish" && zone.low === 8 && zone.high === 10)).toBe(true);
  });

  it("detects a buy-side liquidity sweep", () => {
    const candles = [
      candle(1, 9, 10, 8, 9),
      candle(2, 11, 12, 9, 11),
      candle(3, 10.5, 11, 9, 10),
      candle(4, 11, 12.5, 10, 11.5),
    ];
    const result = analyzeSmartMoneyConcepts(candles, 1);
    expect(result.liquiditySweeps.some((event) => event.side === "buy_side" && event.level === 12)).toBe(true);
  });

  it("detects a bullish break of structure and its order block", () => {
    const candles = [
      candle(1, 9, 10, 8, 9),
      candle(2, 11, 12, 9, 11),
      candle(3, 11, 11.5, 9, 10),
      candle(4, 12, 13, 11, 12.5),
    ];
    const result = analyzeSmartMoneyConcepts(candles, 1);
    expect(result.structureBreaks.some((event) => event.kind === "BOS" && event.direction === "bullish" && event.level === 12)).toBe(true);
    expect(result.orderBlocks.some((zone) => zone.direction === "bullish" && zone.low === 9 && zone.high === 11.5)).toBe(true);
  });

  it("detects a change of character after a bearish swing sequence", () => {
    const candles = [
      candle(1, 9.5, 10, 9, 9.5),
      candle(2, 13, 14, 10, 13),
      candle(3, 11.5, 12, 9, 10),
      candle(4, 9, 11, 8, 9),
      candle(5, 11, 12, 9, 11),
      candle(6, 10, 11, 8, 9),
      candle(7, 8, 10, 7, 8),
      candle(8, 7, 9, 6, 7),
      candle(9, 10, 11, 8, 10),
      candle(10, 12, 13, 9, 12.5),
    ];
    const result = analyzeSmartMoneyConcepts(candles, 1);
    expect(result.structureBreaks.some((event) => event.kind === "CHOCH" && event.direction === "bullish")).toBe(true);
  });

  it("rejects invalid periods and malformed OHLC", () => {
    expect(() => analyzeSmartMoneyConcepts([], 0)).toThrow();
    expect(() => analyzeSmartMoneyConcepts([candle(1, 10, 9, 8, 9)], 1)).toThrow("Série OHLC inválida");
  });
});
