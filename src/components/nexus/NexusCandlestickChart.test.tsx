import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NexusCandlestickChart } from "@/components/nexus/NexusCandlestickChart";
import type { MarketCandle } from "@/lib/market-data/types";
import type { TechnicalAnalysis } from "@/lib/nexus-technical";
import type { SMCAnalysis } from "@/lib/nexus-smc";
import type { ChartAnnotationRecord } from "@/lib/nexus-annotations";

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

const annotations: ChartAnnotationRecord[] = [
  { id: "horizontal", symbol: "EURUSD", timeframe: "H1", annotation: { type: "horizontal_line", price: 1.25, label: "Resistência" }, source: "manual", created_at: "", updated_at: "" },
  { id: "zone", symbol: "EURUSD", timeframe: "H1", annotation: { type: "price_zone", low: 1.1, high: 1.2, label: "Zona" }, source: "manual", created_at: "", updated_at: "" },
  { id: "trend", symbol: "EURUSD", timeframe: "H1", annotation: { type: "trendline", start: { time: candles[0]!.time, price: 1.1 }, end: { time: candles[3]!.time, price: 1.4 }, label: "Linha" }, source: "manual", created_at: "", updated_at: "" },
];
const smc: SMCAnalysis = {
  structureBreaks: [{ kind: "BOS", direction: "bullish", index: 2, time: candles[2]!.time, level: 1.2, brokenSwingTime: candles[1]!.time }],
  liquiditySweeps: [{ side: "buy_side", index: 3, time: candles[3]!.time, level: 1.4, wickExtreme: 1.5 }],
  fairValueGaps: [{ kind: "FVG", direction: "bullish", index: 2, time: candles[2]!.time, low: 1.1, high: 1.2, status: "active" }],
  orderBlocks: [{ kind: "ORDER_BLOCK", direction: "bullish", index: 1, time: candles[1]!.time, low: 1.1, high: 1.4, status: "active", relatedBreakTime: candles[2]!.time }],
  warnings: [],
};

describe("NEXUS candlestick chart", () => {
  it("renders candles, support level, swing points and trendline overlays", () => {
    render(<NexusCandlestickChart candles={candles} analysis={analysis} symbol="EURUSD" timeframe="H1" smc={smc} annotations={annotations} />);
    expect(screen.getByRole("img", { name: /Gráfico de candles de EURUSD/ })).toBeTruthy();
    expect(screen.getByText(/S 1\.00000 · 2/)).toBeTruthy();
    expect(screen.getByText(/Linha de tendência/)).toBeTruthy();
    expect(screen.getByText(/Estrutura: uptrend/)).toBeTruthy();
    expect(screen.getByText("BOS")).toBeTruthy();
    expect(screen.getByText("BSL")).toBeTruthy();
    expect(screen.getByText(/Resistência 1.25000/)).toBeTruthy();
    expect(screen.getByText("Zona")).toBeTruthy();
    expect(screen.getByText("Linha")).toBeTruthy();
    expect(screen.getByText("Anotações manuais: 3")).toBeTruthy();
    expect(screen.getByText(/SMC: 1 BOS.*1 FVG.*1 OB.*1 sweeps/)).toBeTruthy();
  });

  it("does not render without candles", () => {
    const { container } = render(<NexusCandlestickChart candles={[]} analysis={analysis} symbol="EURUSD" timeframe="H1" />);
    expect(container.firstChild).toBeNull();
  });
});
