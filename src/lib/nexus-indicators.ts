import type { MarketCandle } from "@/lib/market-data/types";
import {
  averageTrueRange,
  exponentialMovingAverage,
  relativeStrengthIndex,
  simpleMovingAverage,
} from "@/lib/nexus-technical";

export const CUSTOM_INDICATOR_KINDS = ["SMA", "EMA", "RSI", "ATR"] as const;
export type CustomIndicatorKind = (typeof CUSTOM_INDICATOR_KINDS)[number];
export type CustomIndicatorSource = "close" | "ohlc";

export type CustomIndicatorDefinition = {
  kind: CustomIndicatorKind;
  period: number;
  source: CustomIndicatorSource;
};

export type CustomIndicatorRecord = {
  id: string;
  name: string;
  version: string;
  source_code: string;
  manifest: CustomIndicatorDefinition;
  validation_status: "draft" | "validating" | "validated" | "rejected";
  created_at: string;
};

export type CustomIndicatorResult = {
  name: string;
  kind: CustomIndicatorKind;
  period: number;
  expression: string;
  latestValue: number | null;
  values: (number | null)[];
};

export function validateCustomIndicatorDefinition(value: unknown): CustomIndicatorDefinition {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Definição de indicador inválida.");
  }
  const input = value as Record<string, unknown>;
  if (!CUSTOM_INDICATOR_KINDS.includes(input["kind"] as CustomIndicatorKind)) {
    throw new Error("Tipo de indicador não permitido.");
  }
  if (!Number.isInteger(input["period"]) || Number(input["period"]) < 2 || Number(input["period"]) > 200) {
    throw new Error("O período deve ser um inteiro entre 2 e 200.");
  }
  const expectedSource: CustomIndicatorSource = input["kind"] === "ATR" ? "ohlc" : "close";
  if (input["source"] !== expectedSource) {
    throw new Error("A fonte de preço não corresponde ao tipo de indicador.");
  }
  return {
    kind: input["kind"] as CustomIndicatorKind,
    period: Number(input["period"]),
    source: expectedSource,
  };
}

export function indicatorSourceCode(definition: CustomIndicatorDefinition): string {
  const valid = validateCustomIndicatorDefinition(definition);
  return valid.kind + "(" + valid.source + ", " + valid.period + ")";
}

/** Executes only the four built-in, typed calculations. No user-supplied code is evaluated. */
export function calculateCustomIndicator(
  candles: MarketCandle[],
  definition: CustomIndicatorDefinition,
): (number | null)[] {
  const valid = validateCustomIndicatorDefinition(definition);
  const closes = candles.map((candle) => candle.close);
  switch (valid.kind) {
    case "SMA":
      return simpleMovingAverage(closes, valid.period);
    case "EMA":
      return exponentialMovingAverage(closes, valid.period);
    case "RSI":
      return relativeStrengthIndex(closes, valid.period);
    case "ATR":
      return averageTrueRange(candles, valid.period);
  }
}

export function summarizeCustomIndicator(
  name: string,
  definition: CustomIndicatorDefinition,
  candles: MarketCandle[],
): CustomIndicatorResult {
  const values = calculateCustomIndicator(candles, definition);
  return {
    name,
    kind: definition.kind,
    period: definition.period,
    expression: indicatorSourceCode(definition),
    latestValue: values[values.length - 1] ?? null,
    values,
  };
}
