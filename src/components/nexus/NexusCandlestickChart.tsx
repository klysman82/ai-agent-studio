import type { MarketCandle } from "@/lib/market-data/types";
import type { TechnicalAnalysis } from "@/lib/nexus-technical";
import type { SMCAnalysis } from "@/lib/nexus-smc";
import type { ChartAnnotationRecord } from "@/lib/nexus-annotations";

type Props = {
  candles: MarketCandle[];
  analysis: TechnicalAnalysis;
  symbol: string;
  timeframe: string;
  smc?: SMCAnalysis | null;
  annotations?: ChartAnnotationRecord[];
};

const WIDTH = 1000;
const HEIGHT = 430;
const LEFT = 76;
const RIGHT = 28;
const TOP = 24;
const BOTTOM = 52;

function priceText(price: number, symbol: string) {
  const digits = symbol.toUpperCase().includes("JPY") ? 3
    : symbol.toUpperCase().includes("BTC") ? 2
    : symbol.toUpperCase().startsWith("XAU") ? 2
    : 5;
  return price.toFixed(digits);
}

export function NexusCandlestickChart({ candles, analysis, symbol, timeframe, smc, annotations = [] }: Props) {
  if (!candles.length) return null;

  const plotWidth = WIDTH - LEFT - RIGHT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const rawPrices = candles.flatMap((candle) => [candle.low, candle.high]);
  const allPrices = [
    ...rawPrices,
    ...analysis.levels.map((level) => level.price),
    ...analysis.trendlines.flatMap((line) => line.points.map((point) => point.price)),
    ...(smc?.fairValueGaps ?? []).flatMap((zone) => [zone.low, zone.high]),
    ...(smc?.orderBlocks ?? []).flatMap((zone) => [zone.low, zone.high]),
    ...(smc?.structureBreaks ?? []).map((event) => event.level),
    ...(smc?.liquiditySweeps ?? []).map((event) => event.wickExtreme),
    ...annotations.flatMap((item) => item.annotation.type === "horizontal_line" ? [item.annotation.price] : item.annotation.type === "price_zone" ? [item.annotation.low, item.annotation.high] : [item.annotation.start.price, item.annotation.end.price]),
  ];
  const rawMin = Math.min(...allPrices);
  const rawMax = Math.max(...allPrices);
  const padding = Math.max((rawMax - rawMin) * 0.06, Math.abs(rawMax) * 0.0001);
  const minPrice = rawMin - padding;
  const maxPrice = rawMax + padding;
  const range = maxPrice - minPrice || 1;
  const xAt = (index: number) => LEFT + (index / Math.max(candles.length - 1, 1)) * plotWidth;
  const yAt = (price: number) => TOP + ((maxPrice - price) / range) * plotHeight;
  const candleWidth = Math.max(1.5, Math.min(9, (plotWidth / candles.length) * 0.68));
  const ticks = Array.from({ length: 5 }, (_, index) => minPrice + (range * index) / 4);
  const last = candles[candles.length - 1]!;
  const first = candles[0]!;
  const indexAtTime = (time: number) => {
    const exact = candles.findIndex((candle) => candle.time === time);
    if (exact >= 0) return exact;
    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    candles.forEach((candle, index) => {
      const distance = Math.abs(candle.time - time);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });
    return nearestIndex;
  };

  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Gráfico técnico do NEXUS · {symbol.toUpperCase()} · {timeframe}</h3>
          <p className="text-xs text-muted-foreground">Candles fechados do feed indicativo · níveis e linhas calculados pelo motor NEXUS</p>
        </div>
        <span className="rounded-full border border-border px-2 py-1 text-xs">Qualidade não verificada</span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`Gráfico de candles de ${symbol} no período ${timeframe}, com suportes, resistências e linhas de tendência calculadas.`}
          className="block min-w-[620px] w-full text-muted-foreground"
        >
          {ticks.map((price, index) => (
            <g key={index}>
              <line x1={LEFT} x2={WIDTH - RIGHT} y1={yAt(price)} y2={yAt(price)} className="stroke-border" strokeDasharray="3 5" />
              <text x={LEFT - 10} y={yAt(price) + 4} textAnchor="end" className="fill-current text-[11px]">{priceText(price, symbol)}</text>
            </g>
          ))}

          {annotations.map((item) => {
            const annotation = item.annotation;
            if (annotation.type === "horizontal_line") {
              return <g key={item.id}>
                <line x1={LEFT} x2={WIDTH - RIGHT} y1={yAt(annotation.price)} y2={yAt(annotation.price)} className="stroke-amber-300" strokeWidth="2" strokeDasharray="6 3" />
                <text x={WIDTH - RIGHT - 4} y={yAt(annotation.price) - 7} textAnchor="end" className="fill-amber-300 text-[11px]">{annotation.label || "Linha manual"} {priceText(annotation.price, symbol)}</text>
              </g>;
            }
            if (annotation.type === "price_zone") {
              return <g key={item.id}>
                <rect x={LEFT} y={yAt(annotation.high)} width={plotWidth} height={Math.max(1, yAt(annotation.low) - yAt(annotation.high))} className="fill-amber-300 stroke-amber-300" fillOpacity="0.08" strokeDasharray="5 4" />
                <text x={LEFT + 6} y={yAt(annotation.high) - 6} className="fill-amber-300 text-[11px]">{annotation.label || "Zona manual"}</text>
              </g>;
            }
            if (annotation.end.time < first.time || annotation.start.time > last.time) return null;
            const startIndex = indexAtTime(annotation.start.time);
            const endIndex = indexAtTime(annotation.end.time);
            return <g key={item.id}>
              <line x1={xAt(startIndex)} y1={yAt(annotation.start.price)} x2={xAt(endIndex)} y2={yAt(annotation.end.price)} className="stroke-amber-300" strokeWidth="2.2" />
              <text x={xAt(endIndex)} y={yAt(annotation.end.price) - 7} className="fill-amber-300 text-[11px]">{annotation.label || "Tendência manual"}</text>
            </g>;
          })}
          {(smc?.fairValueGaps ?? []).map((zone, index) => (
            <rect
              key={"fvg-" + zone.time + "-" + index}
              x={xAt(zone.index)}
              y={yAt(zone.high)}
              width={Math.max(1, WIDTH - RIGHT - xAt(zone.index))}
              height={Math.max(1, yAt(zone.low) - yAt(zone.high))}
              className={zone.direction === "bullish" ? "fill-sky-400 stroke-sky-400" : "fill-orange-400 stroke-orange-400"}
              fillOpacity="0.12"
              strokeDasharray={zone.status === "active" ? "none" : "4 3"}
            />
          ))}
          {(smc?.orderBlocks ?? []).map((zone, index) => (
            <rect
              key={"ob-" + zone.time + "-" + index}
              x={xAt(zone.index)}
              y={yAt(zone.high)}
              width={Math.max(1, WIDTH - RIGHT - xAt(zone.index))}
              height={Math.max(1, yAt(zone.low) - yAt(zone.high))}
              className={zone.direction === "bullish" ? "fill-violet-400 stroke-violet-400" : "fill-amber-400 stroke-amber-400"}
              fillOpacity="0.10"
              strokeDasharray={zone.status === "active" ? "none" : "4 3"}
            />
          ))}

          {analysis.levels.map((level, index) => (
            <g key={`level-${index}`}>
              <line
                x1={LEFT}
                x2={WIDTH - RIGHT}
                y1={yAt(level.price)}
                y2={yAt(level.price)}
                className={level.kind === "support" ? "stroke-emerald-400" : "stroke-rose-400"}
                strokeWidth="1.6"
                strokeDasharray="7 4"
              />
              <text
                x={WIDTH - RIGHT - 4}
                y={yAt(level.price) - 5}
                textAnchor="end"
                className={level.kind === "support" ? "fill-emerald-400 text-[11px]" : "fill-rose-400 text-[11px]"}
              >
                {level.kind === "support" ? "S" : "R"} {priceText(level.price, symbol)} · {level.touches}
              </text>
            </g>
          ))}

          {(smc?.structureBreaks ?? []).map((event, index) => (
            <g key={"break-" + event.time + "-" + index}>
              <line x1={xAt(event.index)} x2={WIDTH - RIGHT} y1={yAt(event.level)} y2={yAt(event.level)} className={event.direction === "bullish" ? "stroke-emerald-300" : "stroke-rose-300"} strokeWidth="1" strokeDasharray="3 4" />
              <text x={xAt(event.index) + 4} y={yAt(event.level) - 7} className={event.direction === "bullish" ? "fill-emerald-300 text-[11px]" : "fill-rose-300 text-[11px]"}>{event.kind}</text>
            </g>
          ))}
          {(smc?.liquiditySweeps ?? []).map((event, index) => (
            <g key={"sweep-" + event.time + "-" + index}>
              <circle cx={xAt(event.index)} cy={yAt(event.wickExtreme)} r="5" className={event.side === "buy_side" ? "fill-rose-300" : "fill-emerald-300"} />
              <text x={xAt(event.index) + 6} y={yAt(event.wickExtreme) - 6} className="fill-current text-[10px]">{event.side === "buy_side" ? "BSL" : "SSL"}</text>
            </g>
          ))}

          {analysis.trendlines.map((line, index) => {
            const firstIndex = indexAtTime(line.points[0].time);
            const secondIndex = indexAtTime(line.points[1].time);
            if (firstIndex < 0 || secondIndex < 0) return null;
            return (
              <line
                key={`trendline-${index}`}
                x1={xAt(firstIndex)}
                y1={yAt(line.points[0].price)}
                x2={xAt(secondIndex)}
                y2={yAt(line.points[1].price)}
                className="stroke-sky-400"
                strokeWidth="2"
                strokeDasharray="5 3"
              />
            );
          })}

          {candles.map((candle, index) => {
            const rising = candle.close >= candle.open;
            const colorClass = rising ? "stroke-emerald-400 fill-emerald-400" : "stroke-rose-400 fill-rose-400";
            const openY = yAt(candle.open);
            const closeY = yAt(candle.close);
            const bodyY = Math.min(openY, closeY);
            const bodyHeight = Math.max(1.4, Math.abs(closeY - openY));
            return (
              <g key={candle.time} className={colorClass}>
                <line x1={xAt(index)} x2={xAt(index)} y1={yAt(candle.high)} y2={yAt(candle.low)} strokeWidth="1.2" />
                <rect x={xAt(index) - candleWidth / 2} y={bodyY} width={candleWidth} height={bodyHeight} rx="0.7" />
              </g>
            );
          })}

          {analysis.swings.map((swing) => {
            const x = xAt(swing.index);
            const y = yAt(swing.price);
            return <circle key={`swing-${swing.time}-${swing.kind}`} cx={x} cy={y} r="3" className={swing.kind === "high" ? "fill-rose-300" : "fill-emerald-300"} />;
          })}

          <line x1={LEFT} x2={WIDTH - RIGHT} y1={HEIGHT - BOTTOM + 8} y2={HEIGHT - BOTTOM + 8} className="stroke-border" />
          <text x={LEFT} y={HEIGHT - 16} textAnchor="start" className="fill-current text-[11px]">{new Date(first.time).toLocaleString("pt-BR")}</text>
          <text x={WIDTH - RIGHT} y={HEIGHT - 16} textAnchor="end" className="fill-current text-[11px]">{new Date(last.time).toLocaleString("pt-BR")}</text>
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400" /> Candle de alta / suporte</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-400" /> Candle de baixa / resistência</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-400" /> Linha de tendência</span>
        <span>Estrutura: {analysis.marketStructure}</span>
        {smc && <span>SMC: {smc.structureBreaks.length} BOS/CHOCH · {smc.fairValueGaps.length} FVG · {smc.orderBlocks.length} OB · {smc.liquiditySweeps.length} sweeps</span>}
        {annotations.length > 0 && <span>Anotações manuais: {annotations.length}</span>}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Visualização técnica calculada sobre dados indicativos. Confirme níveis e preços na corretora; este gráfico não é uma cotação oficial nem uma recomendação de operação.</p>
    </section>
  );
}
