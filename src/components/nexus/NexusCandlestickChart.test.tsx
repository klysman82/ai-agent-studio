import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NexusCandlestickChart } from "@/components/nexus/NexusCandlestickChart";
import type { MarketCandle } from "@/lib/market-data/types";
import type { TechnicalAnalysis } from "@/lib/nexus-technical";

const candles: MarketCandle[] = [
  { time: 1_700_000_000_000, open: 1.1, high: 1.3, low: 1.0, close: 1.2, volume: null },
  { time: 1_700_000_060_000, open: 1.2, high: 1.4, low: 1.1, close: 1.3, volume: null },
  { time: 1_700_000_120_000, open: 1.3, high: 1.35, low: 1.15, close: 1.2, volume: null },
  { time: 1_700_000_180_000, open: 1.2, high: 1.5, low: 1.18, close: 1.4, volume: null },
];

const analysis: TechnicalAnalysis = {
  indicators: [],
  swings: [{ index: 1, time: candles[1]!.time, price: 1.1, kind: "low" }],
  levels: [{ kind: "support", price: 1.0, touches: 2, firstSeen: candles[0]!.time, lastSeen: candles[2]!.time }],
  trendlines: [{
    kind: "support",
    points: [{ time: candles[0]!.time, price: 1.0 }, { time: candles[3]!.time, price: 1.18 }],
    slopePerCandle: 0.06,
    direction: "ascending",
  }],
  marketStructure: "uptrend",
  warnings: [],
};

describe("NEXUS candlestick chart", () => {
  it("renders candles, support level, swing points and trendline overlays", () => {
    render(<NexusCandlestickChart candles={candles} analysis={analysis} symbol="EURUSD" timeframe="H1" />);
    expect(screen.getByRole("img", { name: /Gráfico de candles de EURUSD/ })).toBeTruthy();
    expect(screen.getByText(/S 1\.00000 · 2/)).toBeTruthy();
    expect(screen.getByText(/Linha de tendência/)).toBeTruthy();
    expect(screen.getByText(/Estrutura: uptrend/)).toBeTruthy();
  });

  it("does not render without candles", () => {
    const { container } = render(<NexusCandlestickChart candles={[]} analysis={analysis} symbol="EURUSD" timeframe="H1" />);
    expect(container.firstChild).toBeNull();
  });
});
