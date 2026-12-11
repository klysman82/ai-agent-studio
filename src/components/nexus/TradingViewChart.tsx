import { useEffect, useRef } from "react";

type TradingViewChartProps = { symbol: string; interval: string };

export function TradingViewChart({ symbol, interval }: TradingViewChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    root.replaceChildren();

    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    widget.style.height = "100%";
    widget.style.width = "100%";

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.text = JSON.stringify({
      autosize: true, symbol, interval, timezone: "Etc/UTC", theme: "dark",
      style: "1", locale: "br", allow_symbol_change: true, calendar: false,
      details: false, hide_side_toolbar: false, hide_top_toolbar: false,
      hide_legend: false, hide_volume: false, hotlist: false, save_image: false,
      withdateranges: true, support_host: "https://www.tradingview.com",
    });

    const attribution = document.createElement("div");
    attribution.className = "tradingview-widget-copyright";
    const link = document.createElement("a");
    link.href = "https://www.tradingview.com/";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Abrir TradingView";
    attribution.append(link);

    root.append(widget, script, attribution);
    return () => root.replaceChildren();
  }, [symbol, interval]);

  return (
    <section className="nexus-panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Gráfico TradingView</h3>
          <p className="text-xs text-muted-foreground">Visualização incorporada · dados e ferramentas fornecidos pelo TradingView</p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs">Somente visualização</span>
      </div>
      <div ref={containerRef} className="w-full overflow-hidden rounded-lg" style={{ height: "min(68vh, 620px)", minHeight: "420px" }} />
      <p className="mt-3 text-xs text-muted-foreground">
        Este widget não transmite seus próprios candles ao motor do NEXUS nem sincroniza desenhos ou conta da corretora. Para cálculos técnicos, use o feed indicativo independente no Analisador técnico; ele exibe um gráfico separado com candles, suportes, resistências e linhas de tendência. Confirme os preços na sua corretora.
      </p>
    </section>
  );
}
