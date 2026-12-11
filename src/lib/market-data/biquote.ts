import {
  validateCandles,
  type MarketCandle,
  type MarketDataRequest,
  type MarketDataResult,
  type MarketTimeframe,
} from "@/lib/market-data/types";

const BASE_URL = "https://biquote.io";
const INTERVALS: Record<MarketTimeframe, string> = {
  M1: "1m",
  M5: "5m",
  M15: "15m",
  H1: "1h",
  H4: "4h",
  D1: "1d",
};
const TIMEFRAME_MS: Record<MarketTimeframe, number> = {
  M1: 60_000,
  M5: 300_000,
  M15: 900_000,
  H1: 3_600_000,
  H4: 14_400_000,
  D1: 86_400_000,
};

type BiquoteBar = {
  openTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number | null;
  isOpen?: boolean;
};

type BiquoteEnvelope = {
  symbol?: string;
  interval?: string;
  bars?: BiquoteBar[];
  message?: string;
};

/**
 * Fetches closed OHLC candles from biquote's public REST feed.
 * The feed is indicative third-party data, not a broker execution price.
 */
export async function fetchBiquoteCandles(
  request: MarketDataRequest,
  fetcher: typeof fetch = fetch,
): Promise<MarketDataResult<MarketCandle[]>> {
  const symbol = request.symbol.trim().toUpperCase();
  if (!/^[A-Z0-9._-]{3,24}$/.test(symbol)) {
    throw new Error("Símbolo inválido para consulta de mercado.");
  }
  if (!(request.timeframe in INTERVALS)) {
    throw new Error("Período não suportado pela fonte de dados.");
  }
  if (!Number.isInteger(request.limit) || request.limit < 1 || request.limit > 1000) {
    throw new Error("A quantidade de candles deve estar entre 1 e 1000.");
  }

  const url = new URL("/api/" + encodeURIComponent(symbol) + "/ohlc", BASE_URL);
  url.searchParams.set("interval", INTERVALS[request.timeframe]);
  url.searchParams.set("limit", String(request.limit));
  if (request.from !== undefined) url.searchParams.set("from", new Date(request.from).toISOString());
  if (request.to !== undefined) url.searchParams.set("to", new Date(request.to).toISOString());

  const fetchedAt = Date.now();
  const response = await fetcher(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const retryAfter = response.headers.get("Retry-After");
    if (response.status === 429) {
      throw new Error("Fonte de mercado limitou as consultas. Tente novamente em " + (retryAfter ?? "60") + " segundos.");
    }
    if (response.status === 404) throw new Error("Ativo sem candles disponíveis na fonte de dados.");
    throw new Error("Falha na fonte de mercado (HTTP " + response.status + ").");
  }

  const payload = await response.json() as BiquoteEnvelope;
  if (!Array.isArray(payload.bars)) {
    throw new Error(payload.message || "Resposta de mercado inválida: lista de candles ausente.");
  }

  const candles = payload.bars
    .filter((bar) => bar && bar.isOpen !== true)
    .map((bar): MarketCandle => ({
      time: Date.parse(bar.openTime),
      open: Number(bar.open),
      high: Number(bar.high),
      low: Number(bar.low),
      close: Number(bar.close),
      // FX/CFD feeds often report zero because there is no centralized traded volume.
      volume: typeof bar.volume === "number" && Number.isFinite(bar.volume) && bar.volume > 0
        ? bar.volume
        : null,
    }))
    .sort((a, b) => a.time - b.time);

  if (!candles.length) throw new Error("A fonte não retornou candles fechados para o ativo e período selecionados.");
  const issues = validateCandles(candles);
  if (issues.length) throw new Error("Candles rejeitados pela validação: " + issues.join(" "));

  const lastCandle = candles[candles.length - 1]!;
  const warnings = [
    "Fonte externa biquote: preços indicativos de terceiros, sem garantia de precisão ou disponibilidade. Confirme com sua corretora.",
    "Apenas candles fechados são analisados; o candle ainda aberto é descartado.",
  ];
  if (candles.every((candle) => candle.volume === null)) {
    warnings.push("Volume negociado não disponível nesta série; nenhum volume foi estimado.");
  }
  if (candles.length < 20) warnings.push("Menos de 20 candles: médias móveis de 20 períodos ficam indisponíveis.");
  if (fetchedAt - (lastCandle.time + TIMEFRAME_MS[request.timeframe]) > TIMEFRAME_MS[request.timeframe] * 2) {
    warnings.push("O último candle fechado está antigo para o período selecionado; não use esta série como cotação atual.");
  }

  return {
    data: candles,
    providerId: "biquote-indicative",
    providerName: "biquote (feed indicativo de terceiros)",
    quality: "unknown",
    fetchedAt,
    dataTimestamp: lastCandle.time,
    warnings,
  };
}
