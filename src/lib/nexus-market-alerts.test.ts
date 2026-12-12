import { describe, expect, it } from "vitest";
import { generateMarketAlerts } from "@/lib/nexus-market-alerts";
import type { MarketCandle } from "@/lib/market-data/types";

function candlesFromCloses(closes: number[]): MarketCandle[] {
  return closes.map((close, index) => ({
    time: Date.UTC(2026, 11, 11, 0, index),
    open: close,
    high: close + 0.01,
    low: close - 0.01,
    close,
    volume: null,
  }));
}

describe("NEXUS on-demand market alerts", () => {
  it("does not emit alerts when the candle series is too short", () => {
    const candles = candlesFromCloses(Array.from({ length: 10 }, (_, index) => 1 + index / 100));
    const result = generateMarketAlerts({
      symbol: "EURUSD", timeframe: "M1", candles,
      dataTimestamp: candles.at(-1)!.time, now: candles.at(-1)!.time + 60_000,
      providerId: "biquote-indicative",
    });
    expect(result.eligible).toBe(false);
    expect(result.alerts).toEqual([]);
  });

  it("rejects stale candles rather than presenting them as current", () => {
    const candles = candlesFromCloses(Array.from({ length: 30 }, (_, index) => 1 + index / 100));
    const last = candles.at(-1)!;
    const result = generateMarketAlerts({
      symbol: "EURUSD", timeframe: "M1", candles,
      dataTimestamp: last.time, now: last.time + 10 * 60_000,
      providerId: "biquote-indicative",
    });
    expect(result.eligible).toBe(false);
    expect(result.alerts).toEqual([]);
    expect(result.reason).toMatch(/antigos/);
  });

  it("rejects a mismatched data timestamp and unknown providers", () => {
    const candles = candlesFromCloses(Array.from({ length: 30 }, (_, index) => 1 + index / 100));
    const last = candles.at(-1)!;
    const mismatch = generateMarketAlerts({
      symbol: "EURUSD", timeframe: "M1", candles,
      dataTimestamp: last.time - 60_000, now: last.time + 60_000,
      providerId: "biquote-indicative",
    });
    const provider = generateMarketAlerts({
      symbol: "EURUSD", timeframe: "M1", candles,
      dataTimestamp: last.time, now: last.time + 60_000,
      providerId: "unknown-provider",
    });
    expect(mismatch.eligible).toBe(false);
    expect(provider.eligible).toBe(false);
  });

  it("returns a deterministic, explainable alert when a closed candle crosses EMA20", () => {
    const closes = Array.from({ length: 24 }, (_, index) => 1.2 - index * 0.002);
    closes.push(1.3);
    const candles = candlesFromCloses(closes);
    const last = candles.at(-1)!;
    const result = generateMarketAlerts({
      symbol: "eurusd", timeframe: "M1", candles,
      dataTimestamp: last.time, now: last.time + 60_000,
      providerId: "biquote-indicative",
    });
    expect(result.eligible).toBe(true);
    expect(result.alerts.some((alert) => alert.kind === "ema20_cross_up")).toBe(true);
    const alert = result.alerts.find((item) => item.kind === "ema20_cross_up")!;
    expect(alert.id).toBe("EURUSD:M1:" + last.time + ":ema20_cross_up");
    expect(alert.rationale).toContain("candle fechado");
    expect(alert.disclaimer).toContain("Não é recomendação");
    expect(alert.quality).toBe("unknown");
  });
});
