import { describe, expect, it, vi } from "vitest";
import { fetchBiquoteCandles } from "@/lib/market-data/biquote";

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("biquote market-data adapter", () => {
  it("normalizes closed candles oldest-first and discards the open candle", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      symbol: "EURUSD",
      interval: "1h",
      bars: [
        { openTime: "2026-12-11T12:00:00Z", open: 1.2, high: 1.3, low: 1.1, close: 1.25, volume: 0, isOpen: true },
        { openTime: "2026-12-11T11:00:00Z", open: 1.1, high: 1.2, low: 1.0, close: 1.15, volume: 0, isOpen: false },
        { openTime: "2026-12-11T10:00:00Z", open: 1.0, high: 1.1, low: 0.9, close: 1.05, volume: 0, isOpen: false },
      ],
    }));
    const result = await fetchBiquoteCandles({ symbol: "eurusd", timeframe: "H1", limit: 3 }, fetcher);
    expect(result.providerId).toBe("biquote-indicative");
    expect(result.quality).toBe("unknown");
    expect(result.data).toHaveLength(2);
    expect(result.data[0]!.close).toBe(1.05);
    expect(result.data[1]!.close).toBe(1.15);
    expect(result.data.every((candle) => candle.volume === null)).toBe(true);
    expect(result.warnings.some((warning) => warning.includes("Volume negociado não disponível"))).toBe(true);
    expect(fetcher).toHaveBeenCalledWith(
      "https://biquote.io/api/EURUSD/ohlc?interval=1h&limit=3",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  it("rejects malformed OHLC instead of repairing it", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      bars: [{ openTime: "2026-12-11T10:00:00Z", open: 1, high: 0.5, low: 0.9, close: 1, isOpen: false }],
    }));
    await expect(fetchBiquoteCandles({ symbol: "EURUSD", timeframe: "H1", limit: 1 }, fetcher))
      .rejects.toThrow("Candles rejeitados pela validação");
  });

  it("reports rate limits and validates symbols and limits", async () => {
    const limited = vi.fn().mockResolvedValue(response({ message: "rate limited" }, 429));
    await expect(fetchBiquoteCandles({ symbol: "EURUSD", timeframe: "H1", limit: 10 }, limited))
      .rejects.toThrow("limitou as consultas");
    await expect(fetchBiquoteCandles({ symbol: "EUR/USD", timeframe: "H1", limit: 10 }, limited))
      .rejects.toThrow("Símbolo inválido");
    await expect(fetchBiquoteCandles({ symbol: "EURUSD", timeframe: "H1", limit: 1001 }, limited))
      .rejects.toThrow("entre 1 e 1000");
    expect(limited).toHaveBeenCalledTimes(1);
  });

  it("rejects a response without bars", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ message: "bad response" }));
    await expect(fetchBiquoteCandles({ symbol: "EURUSD", timeframe: "H1", limit: 10 }, fetcher))
      .rejects.toThrow("bad response");
  });
});
