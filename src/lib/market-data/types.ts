/**
 * Provider-neutral market-data contracts for NEXUS.
 * Adapters must normalize provider responses before they reach analysis.
 * No adapter may label delayed, cached or simulated data as live.
 */

export const MARKET_TIMEFRAMES = ["M1", "M5", "M15", "H1", "H4", "D1"] as const;
export type MarketTimeframe = (typeof MARKET_TIMEFRAMES)[number];

export type MarketCandle = {
  /** Unix timestamp in milliseconds for the candle open. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Provider-reported volume; null means unavailable, never inferred. */
  volume: number | null;
};

export type MarketQuote = {
  symbol: string;
  bid: number;
  ask: number;
  timestamp: number;
};

export type MarketDataQuality = "live" | "delayed" | "cached" | "simulated" | "unknown";

export type MarketDataRequest = {
  symbol: string;
  timeframe: MarketTimeframe;
  from?: number;
  to?: number;
  limit: number;
};

export type MarketDataResult<T> = {
  data: T;
  providerId: string;
  providerName: string;
  quality: MarketDataQuality;
  fetchedAt: number;
  dataTimestamp: number;
  warnings: string[];
};

export type MarketDataErrorCode =
  | "PROVIDER_NOT_CONFIGURED"
  | "UNSUPPORTED_SYMBOL"
  | "UNSUPPORTED_TIMEFRAME"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "INVALID_RESPONSE"
  | "STALE_DATA";

export type MarketDataError = {
  code: MarketDataErrorCode;
  message: string;
  retryable: boolean;
};

export type MarketDataAdapter = {
  readonly id: string;
  readonly name: string;
  readonly quality: Exclude<MarketDataQuality, "simulated"> | "simulated";
  supportsSymbol(symbol: string): boolean;
  getCandles(request: MarketDataRequest): Promise<MarketDataResult<MarketCandle[]>>;
  getQuote?(symbol: string): Promise<MarketDataResult<MarketQuote>>;
};

/**
 * Validates normalized OHLC candles without attempting to repair provider data.
 * Returns all detected issues so callers can reject incomplete market evidence.
 */
export function validateCandles(candles: MarketCandle[]): string[] {
  const issues: string[] = [];
  let previousTime = -Infinity;

  if (candles.length === 0) return ["A série não contém candles."];

  candles.forEach((candle, index) => {
    // Validate volume independently so another invalid field cannot hide it.
    if (candle.volume !== null && (!Number.isFinite(candle.volume) || candle.volume < 0)) {
      issues.push(`Candle ${index}: volume inválido.`);
    }

    const values = [candle.time, candle.open, candle.high, candle.low, candle.close];
    if (!values.every(Number.isFinite)) {
      issues.push(`Candle ${index}: contém valores não numéricos.`);
      return;
    }
    if (!Number.isInteger(candle.time) || candle.time <= 0) {
      issues.push(`Candle ${index}: horário inválido.`);
    }
    if ([candle.open, candle.high, candle.low, candle.close].some((price) => price <= 0)) {
      issues.push(`Candle ${index}: preço deve ser maior que zero.`);
    }
    if (candle.high < Math.max(candle.open, candle.close, candle.low)) {
      issues.push(`Candle ${index}: máxima inconsistente.`);
    }
    if (candle.low > Math.min(candle.open, candle.close, candle.high)) {
      issues.push(`Candle ${index}: mínima inconsistente.`);
    }
    if (candle.time <= previousTime) {
      issues.push(`Candle ${index}: candles fora de ordem ou horário duplicado.`);
    }
    previousTime = candle.time;
  });

  return issues;
}

/** Freshness is explicit and deterministic; callers provide the current time. */
export function isMarketDataFresh(dataTimestamp: number, now: number, maxAgeMs: number): boolean {
  return (
    Number.isFinite(dataTimestamp) &&
    Number.isFinite(now) &&
    Number.isFinite(maxAgeMs) &&
    dataTimestamp > 0 &&
    now >= dataTimestamp &&
    maxAgeMs >= 0 &&
    now - dataTimestamp <= maxAgeMs
  );
}
