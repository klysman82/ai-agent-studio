import { averageTrueRange, detectSwingPoints, type SwingPoint } from "@/lib/nexus-technical";
import { validateCandles, type MarketCandle } from "@/lib/market-data/types";

export type SMCDirection = "bullish" | "bearish";
export type SMCZoneStatus = "active" | "mitigated" | "filled" | "invalidated";

export type StructureBreakEvent = {
  kind: "BOS" | "CHOCH";
  direction: SMCDirection;
  index: number;
  time: number;
  level: number;
  brokenSwingTime: number;
};

export type LiquiditySweepEvent = {
  side: "buy_side" | "sell_side";
  index: number;
  time: number;
  level: number;
  wickExtreme: number;
};

export type SMCZone = {
  kind: "FVG" | "ORDER_BLOCK";
  direction: SMCDirection;
  index: number;
  time: number;
  low: number;
  high: number;
  status: SMCZoneStatus;
  relatedBreakTime?: number;
};

export type SMCAnalysis = {
  structureBreaks: StructureBreakEvent[];
  liquiditySweeps: LiquiditySweepEvent[];
  fairValueGaps: SMCZone[];
  orderBlocks: SMCZone[];
  warnings: string[];
};

type TrendBias = SMCDirection | "neutral";

function priorTrend(swings: SwingPoint[], index: number, lookback: number): TrendBias {
  const confirmed = swings.filter((point) => point.index + lookback < index);
  const highs = confirmed.filter((point) => point.kind === "high").slice(-2);
  const lows = confirmed.filter((point) => point.kind === "low").slice(-2);
  if (highs.length < 2 || lows.length < 2) return "neutral";
  const higherHighs = highs[1]!.price > highs[0]!.price;
  const higherLows = lows[1]!.price > lows[0]!.price;
  const lowerHighs = highs[1]!.price < highs[0]!.price;
  const lowerLows = lows[1]!.price < lows[0]!.price;
  if (higherHighs && higherLows) return "bullish";
  if (lowerHighs && lowerLows) return "bearish";
  return "neutral";
}

function zoneStatus(
  candles: MarketCandle[],
  startIndex: number,
  low: number,
  high: number,
  direction: SMCDirection,
): SMCZoneStatus {
  for (let index = startIndex + 1; index < candles.length; index++) {
    const candle = candles[index]!;
    if (direction === "bullish" && candle.close < low) return "invalidated";
    if (direction === "bearish" && candle.close > high) return "invalidated";
    if (direction === "bullish" && candle.low <= low) return "filled";
    if (direction === "bearish" && candle.high >= high) return "filled";
    if (candle.low <= high && candle.high >= low) return "mitigated";
  }
  return "active";
}

function findOrderBlock(
  candles: MarketCandle[],
  event: StructureBreakEvent,
  lookback: number,
): SMCZone | null {
  const firstIndex = Math.max(0, event.index - 10);
  for (let index = event.index - 1; index >= firstIndex; index--) {
    const candle = candles[index]!;
    const oppositeCandle = event.direction === "bullish"
      ? candle.close < candle.open
      : candle.close > candle.open;
    if (!oppositeCandle) continue;
    return {
      kind: "ORDER_BLOCK",
      direction: event.direction,
      index,
      time: candle.time,
      low: candle.low,
      high: candle.high,
      status: zoneStatus(candles, index, candle.low, candle.high, event.direction),
      relatedBreakTime: event.time,
    };
  }
  return null;
}

/**
 * Deterministic SMC heuristics. Events/zones are descriptive chart evidence,
 * not a complete institutional order-flow model or a trade signal.
 */
export function analyzeSmartMoneyConcepts(candles: MarketCandle[], lookback = 3): SMCAnalysis {
  const issues = validateCandles(candles);
  if (issues.length) throw new Error("Série OHLC inválida para SMC: " + issues.join(" "));
  if (!Number.isInteger(lookback) || lookback < 1 || lookback > 10) {
    throw new Error("Lookback SMC deve ser um inteiro entre 1 e 10.");
  }

  const swings = detectSwingPoints(candles, lookback);
  const atr = averageTrueRange(candles, 14);
  const structureBreaks: StructureBreakEvent[] = [];
  const liquiditySweeps: LiquiditySweepEvent[] = [];
  const sweptHighs = new Set<number>();
  const sweptLows = new Set<number>();
  const brokenHighs = new Set<number>();
  const brokenLows = new Set<number>();

  for (let index = 1; index < candles.length; index++) {
    const candle = candles[index]!;
    const previous = candles[index - 1]!;
    const confirmed = swings.filter((point) => point.index + lookback < index);
    const latestHigh = confirmed.filter((point) => point.kind === "high").at(-1);
    const latestLow = confirmed.filter((point) => point.kind === "low").at(-1);

    if (latestHigh && !sweptHighs.has(latestHigh.time) &&
      candle.high > latestHigh.price && candle.close < latestHigh.price) {
      liquiditySweeps.push({
        side: "buy_side",
        index,
        time: candle.time,
        level: latestHigh.price,
        wickExtreme: candle.high,
      });
      sweptHighs.add(latestHigh.time);
    }
    if (latestLow && !sweptLows.has(latestLow.time) &&
      candle.low < latestLow.price && candle.close > latestLow.price) {
      liquiditySweeps.push({
        side: "sell_side",
        index,
        time: candle.time,
        level: latestLow.price,
        wickExtreme: candle.low,
      });
      sweptLows.add(latestLow.time);
    }

    if (latestHigh && !brokenHighs.has(latestHigh.time) &&
      previous.close <= latestHigh.price && candle.close > latestHigh.price) {
      const bias = priorTrend(swings, index, lookback);
      structureBreaks.push({
        kind: bias === "bearish" ? "CHOCH" : "BOS",
        direction: "bullish",
        index,
        time: candle.time,
        level: latestHigh.price,
        brokenSwingTime: latestHigh.time,
      });
      brokenHighs.add(latestHigh.time);
    }
    if (latestLow && !brokenLows.has(latestLow.time) &&
      previous.close >= latestLow.price && candle.close < latestLow.price) {
      const bias = priorTrend(swings, index, lookback);
      structureBreaks.push({
        kind: bias === "bullish" ? "CHOCH" : "BOS",
        direction: "bearish",
        index,
        time: candle.time,
        level: latestLow.price,
        brokenSwingTime: latestLow.time,
      });
      brokenLows.add(latestLow.time);
    }
  }

  const fairValueGaps: SMCZone[] = [];
  for (let index = 2; index < candles.length; index++) {
    const older = candles[index - 2]!;
    const current = candles[index]!;
    const minimumGap = Math.max((atr[index] ?? current.high - current.low) * 0.05, Math.abs(current.close) * 0.000001);
    const bullishGap = current.low - older.high;
    const bearishGap = older.low - current.high;
    if (bullishGap >= minimumGap) {
      fairValueGaps.push({
        kind: "FVG",
        direction: "bullish",
        index,
        time: current.time,
        low: older.high,
        high: current.low,
        status: zoneStatus(candles, index, older.high, current.low, "bullish"),
      });
    } else if (bearishGap >= minimumGap) {
      fairValueGaps.push({
        kind: "FVG",
        direction: "bearish",
        index,
        time: current.time,
        low: current.high,
        high: older.low,
        status: zoneStatus(candles, index, current.high, older.low, "bearish"),
      });
    }
  }

  const orderBlocks = structureBreaks
    .map((event) => findOrderBlock(candles, event, lookback))
    .filter((zone): zone is SMCZone => zone !== null);

  const warnings = [
    "BOS/CHOCH, liquidez, FVG e Order Blocks são heurísticas OHLC determinísticas; não representam o livro de ofertas institucional.",
    "Zonas mitigadas, preenchidas ou invalidadas são classificadas apenas pelos candles disponíveis.",
    "Eventos SMC são evidências descritivas e não geram sinais nem ordens.",
  ];
  if (swings.length < 4) warnings.push("Poucos pivôs confirmados; BOS/CHOCH e varreduras de liquidez podem estar incompletos.");
  if (candles.length < 30) warnings.push("Menos de 30 candles: a leitura SMC pode estar incompleta.");

  return { structureBreaks, liquiditySweeps, fairValueGaps, orderBlocks, warnings };
}
