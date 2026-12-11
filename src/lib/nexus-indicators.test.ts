import { describe, expect, it } from "vitest";
import {
  calculateCustomIndicator,
  indicatorSourceCode,
  summarizeCustomIndicator,
  validateCustomIndicatorDefinition,
} from "@/lib/nexus-indicators";
import type { MarketCandle } from "@/lib/market-data/types";

const candles: MarketCandle[] = Array.from({ length: 20 }, (_, index) => ({
  time: 1_700_000_000_000 + index * 60_000,
  open: index + 1,
  high: index + 2,
  low: index,
  close: index + 1,
  volume: null,
}));

describe("NEXUS custom indicator definitions", () => {
  it("validates and canonicalizes a safe SMA definition", () => {
    const definition = validateCustomIndicatorDefinition({ kind: "SMA", period: 5, source: "close" });
    expect(definition).toEqual({ kind: "SMA", period: 5, source: "close" });
    expect(indicatorSourceCode(definition)).toBe("SMA(close, 5)");
  });

  it("calculates SMA, EMA, RSI and ATR using the deterministic engine", () => {
    expect(calculateCustomIndicator(candles, { kind: "SMA", period: 5, source: "close" }).at(-1)).toBe(18);
    expect(calculateCustomIndicator(candles, { kind: "EMA", period: 5, source: "close" }).at(-1)).toBe(18);
    expect(calculateCustomIndicator(candles, { kind: "RSI", period: 5, source: "close" }).at(-1)).toBe(100);
    expect(calculateCustomIndicator(candles, { kind: "ATR", period: 5, source: "ohlc" }).at(-1)).not.toBeNull();
  });

  it("summarizes the latest value without losing the full series", () => {
    const result = summarizeCustomIndicator("SMA 5", { kind: "SMA", period: 5, source: "close" }, candles);
    expect(result.name).toBe("SMA 5");
    expect(result.expression).toBe("SMA(close, 5)");
    expect(result.latestValue).toBe(18);
    expect(result.values).toHaveLength(20);
  });

  it("rejects unsafe types, periods and source mismatches", () => {
    expect(() => validateCustomIndicatorDefinition({ kind: "SCRIPT", period: 5, source: "close" })).toThrow("não permitido");
    expect(() => validateCustomIndicatorDefinition({ kind: "SMA", period: 1, source: "close" })).toThrow("entre 2 e 200");
    expect(() => validateCustomIndicatorDefinition({ kind: "ATR", period: 14, source: "close" })).toThrow("não corresponde");
  });
});
