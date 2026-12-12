import { analyzeTechnicalMarket } from "@/lib/nexus-technical";
import type { MarketCandle, MarketTimeframe } from "@/lib/market-data/types";

const TIMEFRAME_MS: Record<MarketTimeframe, number> = {
  M1: 60_000,
  M5: 300_000,
  M15: 900_000,
  H1: 3_600_000,
  H4: 14_400_000,
  D1: 86_400_000,
};

export type NexusMarketAlert = {
  id: string;
  symbol: string;
  timeframe: MarketTimeframe;
  candleTime: number;
  detectedAt: number;
  kind: "ema20_cross_up" | "ema20_cross_down" | "rsi_overbought" | "rsi_oversold";
  direction: "bullish" | "bearish";
  title: string;
  rationale: string;
  close: number;
  indicatorValue: number;
  provider: "biquote-indicative";
  quality: "unknown";
  disclaimer: string;
};

export type MarketAlertResult = {
  alerts: NexusMarketAlert[];
  eligible: boolean;
  reason: string | null;
};

/**
 * Produces explainable, event-based alerts from closed candles only.
 * Stale or insufficient data never produces an alert. This is not a trade signal
 * and does not imply that a price is executable at any broker.
 */
export function generateMarketAlerts(input: {
  symbol: string;
  timeframe: MarketTimeframe;
  candles: MarketCandle[];
  dataTimestamp: number;
  now: number;
  providerId: string;
}): MarketAlertResult {
  const { symbol, timeframe, candles, dataTimestamp, now, providerId } = input;
  if (providerId !== "biquote-indicative") {
    return { alerts: [], eligible: false, reason: "Fonte de dados não reconhecida para este mecanismo de alertas." };
  }
  if (candles.length < 22) {
    return { alerts: [], eligible: false, reason: "São necessários pelo menos 22 candles fechados para avaliar EMA20 e RSI14." };
  }
  const interval = TIMEFRAME_MS[timeframe];
  const last = candles[candles.length - 1]!;
  const expectedClose = last.time + interval;
  const maxAge = interval * 2;
  if (
    !Number.isFinite(now) ||
    !Number.isFinite(dataTimestamp) ||
    dataTimestamp !== last.time ||
    now < expectedClose ||
    now - expectedClose > maxAge
  ) {
    return { alerts: [], eligible: false, reason: "Dados antigos ou inconsistentes. Atualize os candles antes de gerar alertas." };
  }

  const analysis = analyzeTechnicalMarket(candles);
  const previous = analysis.indicators[analysis.indicators.length - 2]!;
  const current = analysis.indicators[analysis.indicators.length - 1]!;
  const priorCandle = candles[candles.length - 2]!;
  const alerts: NexusMarketAlert[] = [];
  const normalizedSymbol = symbol.trim().toUpperCase();
  const disclaimer = "Alerta técnico informativo baseado em dados indicativos de terceiros. Não é recomendação nem ordem de compra/venda; confirme preços e condições na corretora.";

  const add = (
    kind: NexusMarketAlert["kind"],
    direction: NexusMarketAlert["direction"],
    title: string,
    rationale: string,
    indicatorValue: number,
  ) => {
    alerts.push({
      id: [normalizedSymbol, timeframe, last.time, kind].join(":"),
      symbol: normalizedSymbol,
      timeframe,
      candleTime: last.time,
      detectedAt: now,
      kind,
      direction,
      title,
      rationale,
      close: last.close,
      indicatorValue,
      provider: "biquote-indicative",
      quality: "unknown",
      disclaimer,
    });
  };

  if (previous.ema20 !== null && current.ema20 !== null) {
    if (priorCandle.close <= previous.ema20 && last.close > current.ema20) {
      add("ema20_cross_up", "bullish", "Fechamento cruzou acima da EMA20",
        "O candle fechado anterior terminou na EMA20 ou abaixo; o último fechou acima da EMA20.", current.ema20);
    } else if (priorCandle.close >= previous.ema20 && last.close < current.ema20) {
      add("ema20_cross_down", "bearish", "Fechamento cruzou abaixo da EMA20",
        "O candle fechado anterior terminou na EMA20 ou acima; o último fechou abaixo da EMA20.", current.ema20);
    }
  }

  if (previous.rsi14 !== null && current.rsi14 !== null) {
    if (previous.rsi14 < 70 && current.rsi14 >= 70) {
      add("rsi_overbought", "bearish", "RSI14 entrou na região acima de 70",
        "O RSI14 cruzou 70 no último candle fechado; isso indica força/momento elevado, não reversão garantida.", current.rsi14);
    } else if (previous.rsi14 > 30 && current.rsi14 <= 30) {
      add("rsi_oversold", "bullish", "RSI14 entrou na região abaixo de 30",
        "O RSI14 cruzou 30 no último candle fechado; isso indica fraqueza/momento extremo, não reversão garantida.", current.rsi14);
    }
  }

  return { alerts, eligible: true, reason: null };
}
