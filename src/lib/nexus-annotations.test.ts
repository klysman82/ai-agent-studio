import { describe, expect, it } from "vitest";
import { validateAnnotationContext, validateChartAnnotation } from "@/lib/nexus-annotations";

describe("NEXUS chart annotation validation", () => {
  it("accepts a horizontal line and normalizes its label", () => {
    expect(validateChartAnnotation({ type: "horizontal_line", price: 1.2345, label: "  Suporte  " }))
      .toEqual({ type: "horizontal_line", price: 1.2345, label: "Suporte" });
  });

  it("accepts a valid price zone", () => {
    expect(validateChartAnnotation({ type: "price_zone", low: 1.1, high: 1.2, label: "Zona" }))
      .toEqual({ type: "price_zone", low: 1.1, high: 1.2, label: "Zona" });
  });

  it("accepts a chronological trendline with positive prices", () => {
    expect(validateChartAnnotation({
      type: "trendline",
      start: { time: 10, price: 1.1 },
      end: { time: 20, price: 1.2 },
      label: "Linha",
    })).toMatchObject({ type: "trendline", start: { time: 10 }, end: { time: 20 } });
  });

  it("rejects inverted zones, invalid prices, non-chronological lines and unknown types", () => {
    expect(() => validateChartAnnotation({ type: "price_zone", low: 2, high: 1 })).toThrow("menor");
    expect(() => validateChartAnnotation({ type: "horizontal_line", price: -1 })).toThrow("positivo");
    expect(() => validateChartAnnotation({ type: "trendline", start: { time: 20, price: 1 }, end: { time: 10, price: 2 } })).toThrow("posterior");
    expect(() => validateChartAnnotation({ type: "script", code: "alert(1)" })).toThrow("não permitido");
  });

  it("normalizes the symbol and validates the timeframe", () => {
    expect(validateAnnotationContext(" eurusd ", "H1")).toEqual({ symbol: "EURUSD", timeframe: "H1" });
    expect(() => validateAnnotationContext("EURUSD", "TICK")).toThrow("Período inválido");
  });
});
