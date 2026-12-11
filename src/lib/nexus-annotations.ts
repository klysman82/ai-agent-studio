import type { MarketTimeframe } from "@/lib/market-data/types";

export type ChartAnnotation =
  | { type: "horizontal_line"; price: number; label: string }
  | { type: "price_zone"; low: number; high: number; label: string }
  | { type: "trendline"; start: { time: number; price: number }; end: { time: number; price: number }; label: string };

export type ChartAnnotationRecord = {
  id: string;
  symbol: string;
  timeframe: MarketTimeframe;
  annotation: ChartAnnotation;
  source: "manual" | "system";
  created_at: string;
  updated_at: string;
};

const ALLOWED_TIMEFRAMES: MarketTimeframe[] = ["M1", "M5", "M15", "H1", "H4", "D1"];

function positivePrice(value: unknown, label: string): number {
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0) throw new Error(label + " deve ser um preço positivo.");
  return price;
}

function normalizedLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 60);
}

export function validateChartAnnotation(value: unknown): ChartAnnotation {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Anotação inválida.");
  }
  const input = value as Record<string, unknown>;
  const label = normalizedLabel(input["label"]);
  if (input["type"] === "horizontal_line") {
    return { type: "horizontal_line", price: positivePrice(input["price"], "Preço"), label };
  }
  if (input["type"] === "price_zone") {
    const low = positivePrice(input["low"], "Limite inferior");
    const high = positivePrice(input["high"], "Limite superior");
    if (low >= high) throw new Error("O limite inferior deve ser menor que o superior.");
    return { type: "price_zone", low, high, label };
  }
  if (input["type"] === "trendline") {
    const start = input["start"];
    const end = input["end"];
    if (!start || typeof start !== "object" || Array.isArray(start) || !end || typeof end !== "object" || Array.isArray(end)) {
      throw new Error("A linha de tendência precisa de dois pontos.");
    }
    const first = start as Record<string, unknown>;
    const second = end as Record<string, unknown>;
    const startTime = Number(first["time"]);
    const endTime = Number(second["time"]);
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
      throw new Error("O segundo ponto da linha deve ser posterior ao primeiro.");
    }
    return {
      type: "trendline",
      start: { time: startTime, price: positivePrice(first["price"], "Preço inicial") },
      end: { time: endTime, price: positivePrice(second["price"], "Preço final") },
      label,
    };
  }
  throw new Error("Tipo de anotação não permitido.");
}

export function validateAnnotationContext(symbol: string, timeframe: string): { symbol: string; timeframe: MarketTimeframe } {
  const normalizedSymbol = symbol.trim().toUpperCase();
  if (!/^[A-Z0-9._-]{3,24}$/.test(normalizedSymbol)) throw new Error("Ativo inválido para anotação.");
  if (!ALLOWED_TIMEFRAMES.includes(timeframe as MarketTimeframe)) throw new Error("Período inválido para anotação.");
  return { symbol: normalizedSymbol, timeframe: timeframe as MarketTimeframe };
}
