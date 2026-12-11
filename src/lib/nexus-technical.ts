import {
  validateCandles,
  type MarketCandle,
} from "@/lib/market-data/types";

export type TechnicalIndicatorPoint = {
  time: number;
  sma20: number | null;
  ema20: number | null;
  rsi14: number | null;
  atr14: number | null;
};

export type SwingPoint = {
  index: number;
  time: number;
  price: number;
  kind: "high" | "low";
};

export type PriceLevel = {
  kind: "support" | "resistance";
  price: number;
  touches: number;
  firstSeen: number;
  lastSeen: number;
};

export type TrendlineEvidence = {
  kind: "support" | "resistance";
  points: [{ time: number; price: number }, { time: number; price: number }];
  slopePerCandle: number;
  direction: "ascending" | "descending" | "flat";
};

export type MarketStructure = "uptrend" | "downtrend" | "range_or_transition" | "insufficient_data";

export type TechnicalAnalysis = {
  indicators: TechnicalIndicatorPoint[];
  swings: SwingPoint[];
  levels: PriceLevel[];
  trendlines: TrendlineEvidence[];
  marketStructure: MarketStructure;
  warnings: string[];
};

function assertPeriod(period: number) {
  if (!Number.isInteger(period) || period < 2) throw new Error("O período do indicador deve ser um inteiro maior que 1.");
}

export function simpleMovingAverage(values: number[], period: number): Array<number | null> {
  assertPeriod(period);
  let sum = 0;
  return values.map((value, index) => {
    sum += value;
    if (index >= period) sum -= values[index - period]!;
    return index < period - 1 ? null : sum / period;
  });
}

export function exponentialMovingAverage(values: number[], period: number): Array<number | null> {
  assertPeriod(period);
  const output: Array<number | null> = Array(values.length).fill(null);
  if (values.length < period) return output;
  let previous = values.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  output[period - 1] = previous;
  const multiplier = 2 / (period + 1);
  for (let index = period; index < values.length; index++) {
    previous = (values[index]! - previous) * multiplier + previous;
    output[index] = previous;
  }
  return output;
}

export function relativeStrengthIndex(values: number[], period = 14): Array<number | null> {
  assertPeriod(period);
  const output: Array<number | null> = Array(values.length).fill(null);
  if (values.length <= period) return output;
  let gains = 0;
  let losses = 0;
  for (let index = 1; index <= period; index++) {
    const change = values[index]! - values[index - 1]!;
    gains += Math.max(change, 0);
    losses += Math.max(-change, 0);
  }
  let averageGain = gains / period;
  let averageLoss = losses / period;
  const calculate = () => averageLoss === 0
    ? averageGain === 0 ? 50 : 100
    : 100 - 100 / (1 + averageGain / averageLoss);
  output[period] = calculate();
  for (let index = period + 1; index < values.length; index++) {
    const change = values[index]! - values[index - 1]!;
    averageGain = (averageGain * (period - 1) + Math.max(change, 0)) / period;
    averageLoss = (averageLoss * (period - 1) + Math.max(-change, 0)) / period;
    output[index] = calculate();
  }
  return output;
}

export function averageTrueRange(candles: MarketCandle[], period = 14): Array<number | null> {
  assertPeriod(period);
  const output: Array<number | null> = Array(candles.length).fill(null);
  if (candles.length < period) return output;
  const ranges = candles.map((candle, index) => {
    if (index === 0) return candle.high - candle.low;
    const previousClose = candles[index - 1]!.close;
    return Math.max(
      candle.high - candle.low,
      Math.abs(candle.high - previousClose),
      Math.abs(candle.low - previousClose),
    );
  });
  let atr = ranges.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  output[period - 1] = atr;
  for (let index = period; index < ranges.length; index++) {
    atr = (atr * (period - 1) + ranges[index]!) / period;
    output[index] = atr;
  }
  return output;
}

export function detectSwingPoints(candles: MarketCandle[], lookback = 3): SwingPoint[] {
  if (!Number.isInteger(lookback) || lookback < 1) throw new Error("Lookback deve ser um inteiro positivo.");
  const swings: SwingPoint[] = [];
  for (let index = lookback; index < candles.length - lookback; index++) {
    const current = candles[index]!;
    const previous = candles.slice(index - lookback, index);
    const next = candles.slice(index + 1, index + lookback + 1);
    // Ties resolve toward the most recent candle, avoiding duplicate pivots.
    const isSwingHigh = previous.every((item) => current.high >= item.high) &&
      next.every((item) => current.high > item.high);
    const isSwingLow = previous.every((item) => current.low <= item.low) &&
      next.every((item) => current.low < item.low);
    if (isSwingHigh) swings.push({ index, time: current.time, price: current.high, kind: "high" });
    if (isSwingLow) swings.push({ index, time: current.time, price: current.low, kind: "low" });
  }
  return swings.sort((a, b) => a.index - b.index || a.price - b.price);
}

export function detectPriceLevels(
  swings: SwingPoint[],
  tolerancePercent = 0.15,
  minimumTouches = 2,
): PriceLevel[] {
  if (!Number.isFinite(tolerancePercent) || tolerancePercent <= 0 || tolerancePercent > 5) {
    throw new Error("A tolerância deve estar entre 0 e 5 por cento.");
  }
  if (!Number.isInteger(minimumTouches) || minimumTouches < 2) {
    throw new Error("São necessários pelo menos dois toques para formar uma região.");
  }
  const clusters: Array<{ kind: "support" | "resistance"; prices: number[]; times: number[] }> = [];
  for (const swing of swings) {
    const kind = swing.kind === "low" ? "support" : "resistance";
    const existing = clusters.find((cluster) =>
      cluster.kind === kind &&
      Math.abs(cluster.prices.reduce((sum, price) => sum + price, 0) / cluster.prices.length - swing.price) /
        swing.price * 100 <= tolerancePercent
    );
    if (existing) {
      existing.prices.push(swing.price);
      existing.times.push(swing.time);
    } else {
      clusters.push({ kind, prices: [swing.price], times: [swing.time] });
    }
  }
  return clusters
    .filter((cluster) => cluster.prices.length >= minimumTouches)
    .map((cluster) => ({
      kind: cluster.kind,
      price: cluster.prices.reduce((sum, price) => sum + price, 0) / cluster.prices.length,
      touches: cluster.prices.length,
      firstSeen: Math.min(...cluster.times),
      lastSeen: Math.max(...cluster.times),
    }))
    .sort((a, b) => b.touches - a.touches);
}

function buildTrendline(swings: SwingPoint[], kind: "support" | "resistance"): TrendlineEvidence | null {
  const selected = swings.filter((point) => point.kind === (kind === "support" ? "low" : "high")).slice(-2);
  if (selected.length !== 2) return null;
  const [first, second] = selected as [SwingPoint, SwingPoint];
  const slopePerCandle = (second.price - first.price) / (second.index - first.index);
  const direction = Math.abs(slopePerCandle) < Number.EPSILON
    ? "flat"
    : slopePerCandle > 0 ? "ascending" : "descending";
  return {
    kind,
    points: [{ time: first.time, price: first.price }, { time: second.time, price: second.price }],
    slopePerCandle,
    direction,
  };
}

function classifyStructure(swings: SwingPoint[]): MarketStructure {
  const highs = swings.filter((point) => point.kind === "high").slice(-2);
  const lows = swings.filter((point) => point.kind === "low").slice(-2);
  if (highs.length < 2 || lows.length < 2) return "insufficient_data";
  const higherHighs = highs[1]!.price > highs[0]!.price;
  const higherLows = lows[1]!.price > lows[0]!.price;
  const lowerHighs = highs[1]!.price < highs[0]!.price;
  const lowerLows = lows[1]!.price < lows[0]!.price;
  if (higherHighs && higherLows) return "uptrend";
  if (lowerHighs && lowerLows) return "downtrend";
  return "range_or_transition";
}

/** Deterministic indicators and price-structure evidence; never creates a trade signal. */
export function analyzeTechnicalMarket(candles: MarketCandle[]): TechnicalAnalysis {
  const issues = validateCandles(candles);
  if (issues.length) throw new Error("Série OHLC inválida: " + issues.join(" "));
  const closes = candles.map((candle) => candle.close);
  const sma = simpleMovingAverage(closes, 20);
  const ema = exponentialMovingAverage(closes, 20);
  const rsi = relativeStrengthIndex(closes, 14);
  const atr = averageTrueRange(candles, 14);
  const swings = detectSwingPoints(candles, 3);
  const levels = detectPriceLevels(swings);
  const trendlines = [
    buildTrendline(swings, "support"),
    buildTrendline(swings, "resistance"),
  ].filter((line): line is TrendlineEvidence => line !== null);
  const warnings = [
    "Indicadores são cálculos técnicos, não previsões nem recomendações de compra/venda.",
    "Suporte, resistência e estrutura dependem do período, do ativo e da qualidade dos candles.",
  ];
  if (candles.length < 20) warnings.push("Menos de 20 candles: SMA/EMA 20 não estarão disponíveis em todos os pontos.");
  return {
    indicators: candles.map((candle, index) => ({
      time: candle.time,
      sma20: sma[index] ?? null,
      ema20: ema[index] ?? null,
      rsi14: rsi[index] ?? null,
      atr14: atr[index] ?? null,
    })),
    swings,
    levels,
    trendlines,
    marketStructure: classifyStructure(swings),
    warnings,
  };
}
