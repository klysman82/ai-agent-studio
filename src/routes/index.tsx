import { useMemo, useState } from "react";
import { evaluateConfluences } from "@/lib/nexus-analysis";
import { createAnalysisSnapshot, createChartAnnotation, deleteChartAnnotation, listChartAnnotations, listCustomIndicators, listMarketAlerts, recordPatternObservation, saveMarketAlerts, searchKnowledgePassages, type KnowledgeSearchResult, type NexusMarketAlertRecord } from "@/lib/nexus-library";
import { NexusAuthGate } from "@/components/nexus/NexusAuthGate";
import { TradingViewChart } from "@/components/nexus/TradingViewChart";
import { calculatePositionSize } from "@/lib/nexus-risk";
import type { EvidenceItem, MarketDataSnapshot } from "@/lib/nexus-learning";
import { fetchBiquoteCandles } from "@/lib/market-data/biquote";
import { generateMarketAlerts } from "@/lib/nexus-market-alerts";
import type { MarketCandle, MarketDataResult, MarketTimeframe } from "@/lib/market-data/types";
import { analyzeTechnicalMarket, type TechnicalAnalysis } from "@/lib/nexus-technical";
import { NexusCandlestickChart } from "@/components/nexus/NexusCandlestickChart";
import { analyzeMultiTimeframe, type MultiTimeframeAnalysis } from "@/lib/nexus-multitimeframe";
import { analyzeSmartMoneyConcepts, type SMCAnalysis } from "@/lib/nexus-smc";
import { summarizeCustomIndicator, type CustomIndicatorResult } from "@/lib/nexus-indicators";
import type { ChartAnnotation, ChartAnnotationRecord } from "@/lib/nexus-annotations";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, BookOpen, BrainCircuit, Check, ClipboardList,
  ChevronDown, CircleAlert, CircleHelp, Crosshair, Gauge, LayoutDashboard,
  LineChart, Menu, Moon, Search, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, Target, TrendingDown, TrendingUp, Wallet, X, Zap,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NEXUS Market AI | Financial Intelligence" },
      { name: "description", content: "NEXUS Market AI — ambiente profissional de análise técnica e gestão de risco." },
      { property: "og:title", content: "NEXUS Market AI" },
      { property: "og:description", content: "Inteligência de mercado, análise multi-timeframe e gestão de risco." },
    ],
  }),
  component: Index,
});

type Tab = "overview" | "analyzer" | "risk";
type Side = "BUY" | "SELL";
type Criteria = "trend" | "structure" | "liquidity" | "zone" | "trigger" | "volume";

const criteriaLabels: Record<Criteria, string> = {
  trend: "Tendência alinhada no H4/H1",
  structure: "BOS / CHOCH / MSS confirmado",
  liquidity: "Liquidez identificada e varrida",
  zone: "Preço em região de interesse (OB / FVG)",
  trigger: "Gatilho confirmado no M5/M1",
  volume: "Volume / fluxo confirma o movimento",
};

function Field({ label, value, onChange, placeholder, suffix, type = "text", min, max, step }: {
  label: string; value: string; onChange: (value: string) => void;
  placeholder?: string; suffix?: string; type?: string; min?: number; max?: number; step?: number;
}) {
  return (
    <label className="nexus-field">
      <span>{label}</span>
      <div className="nexus-input-wrap">
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} min={min} max={max} step={step} />
        {suffix && <small>{suffix}</small>}
      </div>
    </label>
  );
}

function Index() {
  const [tab, setTab] = useState<Tab>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [symbol, setSymbol] = useState("EURUSD");
  const [timeframe, setTimeframe] = useState("H4");
  const [side, setSide] = useState<Side>("BUY");
  const [checked, setChecked] = useState<Record<Criteria, boolean>>({
    trend: false, structure: false, liquidity: false, zone: false, trigger: false, volume: false,
  });
  const [analyzed, setAnalyzed] = useState(false);
  const [auditMessage, setAuditMessage] = useState("");
  const [knowledgeQuestion, setKnowledgeQuestion] = useState("");
  const [knowledgeEvidence, setKnowledgeEvidence] = useState<KnowledgeSearchResult[]>([]);
  const [knowledgeSearchMessage, setKnowledgeSearchMessage] = useState("");
  const [marketDataBusy, setMarketDataBusy] = useState(false);
  const [marketDataMessage, setMarketDataMessage] = useState("");
  const [marketCandles, setMarketCandles] = useState<MarketCandle[]>([]);
  const [marketDataResult, setMarketDataResult] = useState<MarketDataResult<MarketCandle[]> | null>(null);
  const [marketCandlesTimeframe, setMarketCandlesTimeframe] = useState<MarketTimeframe>("H4");
  const [marketAlerts, setMarketAlerts] = useState<NexusMarketAlertRecord[]>([]);
  const [marketAlertsBusy, setMarketAlertsBusy] = useState(false);
  const [marketAlertsMessage, setMarketAlertsMessage] = useState("");
  const [technicalResult, setTechnicalResult] = useState<TechnicalAnalysis | null>(null);
  const [smcResult, setSmcResult] = useState<SMCAnalysis | null>(null);
  const [customIndicatorResults, setCustomIndicatorResults] = useState<CustomIndicatorResult[]>([]);
  const [chartAnnotations, setChartAnnotations] = useState<ChartAnnotationRecord[]>([]);
  const [annotationType, setAnnotationType] = useState<"horizontal_line" | "price_zone" | "trendline">("horizontal_line");
  const [annotationLabel, setAnnotationLabel] = useState("");
  const [annotationPrice, setAnnotationPrice] = useState("");
  const [annotationLow, setAnnotationLow] = useState("");
  const [annotationHigh, setAnnotationHigh] = useState("");
  const [annotationStartPrice, setAnnotationStartPrice] = useState("");
  const [annotationEndPrice, setAnnotationEndPrice] = useState("");
  const [annotationBusy, setAnnotationBusy] = useState(false);
  const [annotationMessage, setAnnotationMessage] = useState("");
  const [multiTimeframeResult, setMultiTimeframeResult] = useState<MultiTimeframeAnalysis | null>(null);
  const [multiTimeframeSnapshots, setMultiTimeframeSnapshots] = useState<MarketDataSnapshot[]>([]);
  const [balance, setBalance] = useState("");
  const [riskPercent, setRiskPercent] = useState("1");
  const [stopPips, setStopPips] = useState("20");
  const [pipValue, setPipValue] = useState("");

  const evaluation = useMemo(() => evaluateConfluences(checked), [checked]);
  const confluences = evaluation.count;
  const positionSize = calculatePositionSize({
    balance: Number(balance),
    riskPercent: Number(riskPercent),
    stopPips: Number(stopPips),
    pipValuePerLot: Number(pipValue),
  });
  const riskCash = positionSize?.riskAmount ?? 0;
  const lotSize = positionSize?.lots ?? 0;
  const analysisStatus = evaluation.status;

  const handleLoadMarketData = async () => {
    setMarketDataBusy(true);
    setMarketDataMessage("Buscando candles fechados...");
    setTechnicalResult(null);
    setSmcResult(null);
    setCustomIndicatorResults([]);
    setMarketCandles([]);
    setMarketDataResult(null);
    setChartAnnotations([]);
    setMultiTimeframeResult(null);
    setMultiTimeframeSnapshots([]);
    try {
      const result = await fetchBiquoteCandles({
        symbol,
        timeframe: timeframe as MarketTimeframe,
        limit: 300,
      });
      const analysis = analyzeTechnicalMarket(result.data);
      const smc = analyzeSmartMoneyConcepts(result.data);
      const savedIndicators = await listCustomIndicators().catch(() => []);
      setCustomIndicatorResults(savedIndicators.map((indicator) => summarizeCustomIndicator(indicator.name, indicator.manifest, result.data)));
      setMarketCandles(result.data);
      setMarketCandlesTimeframe(timeframe as MarketTimeframe);
      setMarketDataResult(result);
      setChartAnnotations(await listChartAnnotations(symbol, timeframe).catch(() => []));
      setTechnicalResult(analysis);
      setSmcResult(smc);
      setMarketDataMessage(result.data.length + " candles fechados recebidos de " + result.providerName + ". Qualidade: não verificada.");
    } catch (error) {
      setMarketDataResult(null);
      setChartAnnotations([]);
      setSmcResult(null);
      setCustomIndicatorResults([]);
      setMarketDataMessage(error instanceof Error ? error.message : "Não foi possível carregar os candles.");
    } finally {
      setMarketDataBusy(false);
    }
  };

  const handleGenerateMarketAlerts = async () => {
    if (!marketDataResult || marketCandles.length === 0) {
      setMarketAlertsMessage("Carregue candles fechados antes de gerar alertas.");
      return;
    }
    setMarketAlertsBusy(true);
    setMarketAlertsMessage("Verificando as condições técnicas...");
    try {
      const result = generateMarketAlerts({
        symbol,
        timeframe: marketCandlesTimeframe,
        candles: marketCandles,
        dataTimestamp: marketDataResult.dataTimestamp,
        now: Date.now(),
        providerId: marketDataResult.providerId,
      });
      if (!result.eligible) {
        setMarketAlertsMessage(result.reason ?? "A série não está elegível para alertas.");
        return;
      }
      const saved = await saveMarketAlerts(result.alerts);
      const history = await listMarketAlerts(symbol, marketCandlesTimeframe);
      setMarketAlerts(history);
      setMarketAlertsMessage(
        result.alerts.length === 0
          ? "Nenhuma condição nova foi identificada nos candles fechados."
          : saved.length + " alerta(s) novo(s) salvo(s) no histórico privado. Condições repetidas não são duplicadas."
      );
    } catch (error) {
      setMarketAlertsMessage(error instanceof Error ? error.message : "Não foi possível gerar ou salvar os alertas.");
    } finally {
      setMarketAlertsBusy(false);
    }
  };

  const handleRefreshMarketAlerts = async () => {
    setMarketAlertsBusy(true);
    setMarketAlertsMessage("Carregando histórico privado...");
    try {
      const history = await listMarketAlerts(symbol, marketCandlesTimeframe);
      setMarketAlerts(history);
      setMarketAlertsMessage(history.length + " alerta(s) no histórico deste ativo e período.");
    } catch (error) {
      setMarketAlertsMessage(error instanceof Error ? error.message : "Não foi possível carregar o histórico.");
    } finally {
      setMarketAlertsBusy(false);
    }
  };

  const handleLoadMultiTimeframe = async () => {
    const frames: MarketTimeframe[] = ["H4", "H1", "M15", "M5"];
    setMarketDataBusy(true);
    setMarketDataMessage("Buscando candles de H4, H1, M15 e M5...");
    setTechnicalResult(null);
    setSmcResult(null);
    setCustomIndicatorResults([]);
    setMarketCandles([]);
    setMarketDataResult(null);
    setChartAnnotations([]);
    setMultiTimeframeResult(null);
    setMultiTimeframeSnapshots([]);
    try {
      const results = await Promise.all(frames.map((frame) => fetchBiquoteCandles({
        symbol,
        timeframe: frame,
        limit: 300,
      })));
      const analyses = results.map((result, index) => ({
        timeframe: frames[index]!,
        analysis: analyzeTechnicalMarket(result.data),
        candleCount: result.data.length,
      }));
      const combined = analyzeMultiTimeframe(analyses);
      const h4Smc = analyzeSmartMoneyConcepts(results[0]!.data);
      const savedIndicators = await listCustomIndicators().catch(() => []);
      setCustomIndicatorResults(savedIndicators.map((indicator) => summarizeCustomIndicator(indicator.name, indicator.manifest, results[0]!.data)));
      const snapshots: MarketDataSnapshot[] = results.map((result, index) => ({
        symbol,
        timeframe: frames[index]!,
        providerId: result.providerId,
        providerName: result.providerName,
        quality: result.quality,
        fetchedAt: result.fetchedAt,
        dataTimestamp: result.dataTimestamp,
        warnings: result.warnings,
        candles: result.data.map((candle) => ({ ...candle })),
      }));
      setMultiTimeframeResult(combined);
      setMultiTimeframeSnapshots(snapshots);
      setMarketCandles(results[0]!.data);
      setMarketCandlesTimeframe("H4");
      setTechnicalResult(analyses[0]!.analysis);
      setSmcResult(h4Smc);
      setMarketDataResult(results[0]!);
      setChartAnnotations(await listChartAnnotations(symbol, "H4").catch(() => []));
      setMarketDataMessage("Quatro períodos carregados. A fonte continua indicativa e não verificada pela corretora.");
    } catch (error) {
      setMultiTimeframeResult(null);
      setMultiTimeframeSnapshots([]);
      setSmcResult(null);
      setCustomIndicatorResults([]);
      setMarketDataMessage(error instanceof Error ? error.message : "Não foi possível carregar todos os períodos.");
    } finally {
      setMarketDataBusy(false);
    }
  };

  const handleSaveAnnotation = async () => {
    if (!marketCandles.length) {
      setAnnotationMessage("Carregue candles antes de salvar uma anotação.");
      return;
    }
    setAnnotationBusy(true);
    setAnnotationMessage("");
    try {
      let annotation: ChartAnnotation;
      if (annotationType === "horizontal_line") {
        annotation = { type: "horizontal_line", price: Number(annotationPrice), label: annotationLabel };
      } else if (annotationType === "price_zone") {
        annotation = { type: "price_zone", low: Number(annotationLow), high: Number(annotationHigh), label: annotationLabel };
      } else {
        annotation = {
          type: "trendline",
          start: { time: marketCandles[0]!.time, price: Number(annotationStartPrice) },
          end: { time: marketCandles[marketCandles.length - 1]!.time, price: Number(annotationEndPrice) },
          label: annotationLabel,
        };
      }
      const saved = await createChartAnnotation(symbol, marketCandlesTimeframe, annotation);
      setChartAnnotations((current) => [...current, saved]);
      setAnnotationLabel("");
      setAnnotationPrice("");
      setAnnotationLow("");
      setAnnotationHigh("");
      setAnnotationStartPrice("");
      setAnnotationEndPrice("");
      setAnnotationMessage("Anotação privada salva no gráfico.");
    } catch (error) {
      setAnnotationMessage(error instanceof Error ? error.message : "Não foi possível salvar a anotação.");
    } finally {
      setAnnotationBusy(false);
    }
  };

  const handleDeleteAnnotation = async (annotationId: string) => {
    setAnnotationBusy(true);
    setAnnotationMessage("");
    try {
      await deleteChartAnnotation(annotationId);
      setChartAnnotations((current) => current.filter((item) => item.id !== annotationId));
      setAnnotationMessage("Anotação removida.");
    } catch (error) {
      setAnnotationMessage(error instanceof Error ? error.message : "Não foi possível remover a anotação.");
    } finally {
      setAnnotationBusy(false);
    }
  };

  const handleEvaluate = async () => {
    setAnalyzed(true);
    setAuditMessage("Salvando registro de auditoria...");
    let retrievedEvidence: KnowledgeSearchResult[] = [];
    if (knowledgeQuestion.trim().length >= 2) {
      setKnowledgeSearchMessage("Consultando os materiais privados...");
      try {
        retrievedEvidence = await searchKnowledgePassages(knowledgeQuestion, 5);
        setKnowledgeEvidence(retrievedEvidence);
        setKnowledgeSearchMessage(retrievedEvidence.length ? retrievedEvidence.length + " trecho(s) recuperado(s) da biblioteca." : "Nenhum trecho correspondente foi encontrado.");
      } catch (error) {
        setKnowledgeEvidence([]);
        setKnowledgeSearchMessage(error instanceof Error ? "Busca indisponível: " + error.message : "Busca bibliográfica indisponível.");
      }
    } else {
      setKnowledgeEvidence([]);
      setKnowledgeSearchMessage("Digite pelo menos dois caracteres para consultar a biblioteca.");
    }
    const marketEvidence: EvidenceItem[] = [
      ...(technicalResult && marketCandles.length > 0 ? [
      {
        id: "market-feed-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "market_fact" as const,
        label: "Candles fechados recebidos do feed indicativo",
        detail: marketCandles.length + " candles OHLC validados; fonte biquote; qualidade desconhecida e preços não garantidos pela corretora.",
        source: "biquote · https://biquote.io",
        timeframe: marketCandlesTimeframe,
        timestamp: new Date(marketCandles[marketCandles.length - 1]!.time).toISOString(),
      },
      {
        id: "market-structure-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "calculation" as const,
        label: "Estrutura técnica calculada",
        detail: technicalResult.marketStructure,
        source: "NEXUS Technical Engine",
        timeframe: marketCandlesTimeframe,
      },
      {
        id: "market-indicators-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "calculation" as const,
        label: "Indicadores técnicos calculados",
        detail: [
          "SMA20: " + (technicalResult.indicators[technicalResult.indicators.length - 1]?.sma20?.toString() ?? "indisponível"),
          "EMA20: " + (technicalResult.indicators[technicalResult.indicators.length - 1]?.ema20?.toString() ?? "indisponível"),
          "RSI14: " + (technicalResult.indicators[technicalResult.indicators.length - 1]?.rsi14?.toString() ?? "indisponível"),
          "ATR14: " + (technicalResult.indicators[technicalResult.indicators.length - 1]?.atr14?.toString() ?? "indisponível"),
        ].join("; "),
        source: "NEXUS Technical Engine",
        timeframe: marketCandlesTimeframe,
      },
      {
        id: "market-levels-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "calculation" as const,
        label: "Regiões de suporte e resistência",
        detail: technicalResult.levels.length
          ? technicalResult.levels.map((level) => level.kind + " " + level.price + " (" + level.touches + " toques)").join("; ")
          : "Nenhuma região com o mínimo de toques foi identificada.",
        source: "NEXUS Technical Engine",
        timeframe: marketCandlesTimeframe,
      },
    ] : []),
      ...(chartAnnotations.length ? [{
        id: "manual-chart-annotations-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "market_fact" as const,
        label: "Anotações manuais do usuário",
        detail: chartAnnotations.map((item) => {
          const annotation = item.annotation;
          if (annotation.type === "horizontal_line") return (annotation.label || "Linha") + " em " + annotation.price;
          if (annotation.type === "price_zone") return (annotation.label || "Zona") + " entre " + annotation.low + " e " + annotation.high;
          return (annotation.label || "Tendência") + " de " + annotation.start.price + " até " + annotation.end.price;
        }).join("; "),
        source: "NEXUS Manual Chart Annotations",
        timeframe: marketCandlesTimeframe,
      }] : []),
      ...(customIndicatorResults.length ? [{
        id: "custom-indicators-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "calculation" as const,
        label: "Indicadores personalizados do usuário",
        detail: customIndicatorResults.map((indicator) => indicator.name + " [" + indicator.expression + "]: " + (indicator.latestValue === null ? "indisponível" : indicator.latestValue)).join("; "),
        source: "NEXUS Custom Indicator Engine",
        timeframe: marketCandlesTimeframe,
      }] : []),
      ...(smcResult ? [{
        id: "market-smc-" + symbol.toUpperCase() + "-" + marketCandlesTimeframe,
        kind: "calculation" as const,
        label: "Eventos SMC heurísticos",
        detail: "Contagens — BOS/CHOCH: " + smcResult.structureBreaks.length + ", varreduras: " + smcResult.liquiditySweeps.length + ", FVG: " + smcResult.fairValueGaps.length + ", OB: " + smcResult.orderBlocks.length + ". | BOS/CHOCH: " + smcResult.structureBreaks.slice(-10).map((event) => event.kind + " " + event.direction + " em " + event.level + " (" + new Date(event.time).toISOString() + ")").join("; ") + " | Liquidez: " + smcResult.liquiditySweeps.slice(-10).map((event) => event.side + " em " + event.level + " (" + new Date(event.time).toISOString() + ")").join("; ") + " | FVG: " + smcResult.fairValueGaps.slice(-10).map((zone) => zone.direction + " [" + zone.low + ", " + zone.high + "] " + zone.status).join("; ") + " | OB: " + smcResult.orderBlocks.slice(-10).map((zone) => zone.direction + " [" + zone.low + ", " + zone.high + "] " + zone.status).join("; "),
        source: "NEXUS SMC Heuristics",
        timeframe: marketCandlesTimeframe,
      }] : []),
      ...(multiTimeframeResult ? [{
        id: "market-mtf-" + symbol.toUpperCase(),
        kind: "calculation" as const,
        label: "Alinhamento multi-timeframe H4/H1/M15/M5",
        detail: "Macro: " + multiTimeframeResult.macroBias + "; micro: " + multiTimeframeResult.microBias + "; geral: " + multiTimeframeResult.overallBias + ". Decisão: AGUARDAR.",
        source: "NEXUS Multi-Timeframe Engine",
        timeframe: "H4/H1/M15/M5",
      }] : []),
    ];
    const evidence: EvidenceItem[] = [
      ...(Object.keys(criteriaLabels) as Criteria[])
        .filter((key) => checked[key])
        .map((key) => ({
          id: key,
          kind: "user_input" as const,
          label: criteriaLabels[key],
          detail: "Critério marcado manualmente pelo usuário; não foi confirmado automaticamente por dados de mercado.",
          timeframe,
        })),
      ...retrievedEvidence.map((item) => ({
        id: item.passage_id,
        kind: "retrieved_reference" as const,
        label: item.document_title,
        detail: item.passage_text,
        source: item.original_name,
        ...(item.page_number !== null ? { page: item.page_number } : {}),
        timeframe,
      })),
      ...marketEvidence,
    ];
    try {
      const savedAnalysis = await createAnalysisSnapshot({
        symbol,
        decision: "AGUARDAR",
        rationale: evaluation.summary + " A decisão permanece AGUARDAR; o feed disponível é indicativo, não verificado pela corretora, e não substitui uma validação independente." + (multiTimeframeResult ? " Alinhamento multi-timeframe: macro " + multiTimeframeResult.macroBias + ", micro " + multiTimeframeResult.microBias + ", geral " + multiTimeframeResult.overallBias + "." : "") + (retrievedEvidence.length ? " Foram recuperadas " + retrievedEvidence.length + " referências da biblioteca privada; elas são contexto documental, não confirmação de mercado." : ""),
        timeframes: multiTimeframeSnapshots.length ? multiTimeframeSnapshots.map((snapshot) => snapshot.timeframe) : [timeframe],
        evidence,
        opposingEvidence: [],
        limitations: [
          "Checklist informado manualmente pelo usuário.",
          ...(marketCandles.length ? ["Candles de fonte externa indicativa, qualidade desconhecida e não verificados pela corretora."] : ["Nenhum candle real foi carregado nesta análise."]),
          ...(technicalResult ? [] : ["Indicadores e estrutura técnica não foram calculados porque nenhum candle foi carregado."]),
          ...(multiTimeframeResult ? multiTimeframeResult.warnings : []),
          ...(smcResult ? smcResult.warnings : []),
          "Nenhuma entrada ou alvo foi calculado.",
          ...(knowledgeQuestion.trim().length >= 2 && retrievedEvidence.length === 0 ? ["A consulta à biblioteca não retornou trechos utilizáveis ou a busca estava indisponível."] : []),
        ],
        ...(multiTimeframeSnapshots.length ? { marketDataSnapshots: multiTimeframeSnapshots } : {}),
        ...(multiTimeframeSnapshots.length === 0 && marketDataResult ? { marketDataSnapshot: {
          symbol,
          timeframe: marketCandlesTimeframe,
          providerId: marketDataResult.providerId,
          providerName: marketDataResult.providerName,
          quality: marketDataResult.quality,
          fetchedAt: marketDataResult.fetchedAt,
          dataTimestamp: marketDataResult.dataTimestamp,
          warnings: marketDataResult.warnings,
          candles: marketDataResult.data.map((candle) => ({ ...candle })),
        } satisfies MarketDataSnapshot } : {}),
        engineVersion: "nexus-technical-smc-mtf-1.2.0",
        rulesetVersion: "confluence-1.0.0",
      });
      const selectedCriteria = (Object.keys(criteriaLabels) as Criteria[]).filter((key) => checked[key]);
      if (selectedCriteria.length > 0) {
        await recordPatternObservation({
          analysisId: savedAnalysis.id,
          patternKey: `${symbol.trim().toUpperCase()}:${timeframe}:${selectedCriteria.join("+")}`,
          features: { criteria: selectedCriteria, directionInEvaluation: side, source: "manual_checklist" },
        });
      }
      setAuditMessage("Análise e padrão manual registrados no histórico privado como AGUARDAR.");
    } catch (error) {
      setAuditMessage(error instanceof Error ? error.message : "Não foi possível salvar no histórico. A avaliação local continua disponível.");
    }
  };

  const openTab = (next: Tab) => {
    setTab(next);
    setMobileMenu(false);
  };

  return (
    <NexusAuthGate>
    <main className="nexus-shell">
      <aside className={`nexus-sidebar ${mobileMenu ? "is-open" : ""}`}>
        <div className="nexus-brand">
          <div className="nexus-brand-mark"><BrainCircuit size={22} /></div>
          <div><strong>NEXUS</strong><span>MARKET AI</span></div>
          <button className="nexus-icon-btn mobile-close" onClick={() => setMobileMenu(false)} aria-label="Fechar menu"><X size={18} /></button>
        </div>
        <div className="nexus-workspace-label">WORKSPACE</div>
        <nav className="nexus-nav" aria-label="Navegação principal">
          <button className={tab === "overview" ? "active" : ""} onClick={() => openTab("overview")}><LayoutDashboard size={18} /> Visão geral</button>
          <button className={tab === "analyzer" ? "active" : ""} onClick={() => openTab("analyzer")}><Crosshair size={18} /> Analisador técnico <span className="nav-tag">MVP</span></button>
          <button className={tab === "risk" ? "active" : ""} onClick={() => openTab("risk")}><Wallet size={18} /> Gestão de risco</button>
          <a href="/knowledge" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"><BookOpen size={18} /> Biblioteca de conhecimento</a>
          <a href="/audit" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"><ClipboardList size={18} /> Auditoria e aprendizado</a>
          <a href="/indicators" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"><SlidersHorizontal size={18} /> Indicadores personalizados</a>
        </nav>
        <div className="nexus-sidebar-divider" />
        <div className="nexus-workspace-label">METODOLOGIA</div>
        <div className="nexus-method-list">
          <span><Activity size={16} /> Price Action</span>
          <span><LayersIcon /> Smart Money Concepts</span>
          <span><Target size={16} /> Liquidez & zonas</span>
          <span><LineChart size={16} /> Volume & fluxo</span>
        </div>
        <div className="nexus-sidebar-bottom">
          <div className="nexus-security"><ShieldCheck size={17} /><span><b>Modo de segurança</b><small>Sem execução automática</small></span></div>
          <div className="nexus-profile"><div className="profile-avatar">N</div><span><b>NEXUS Workspace</b><small>Ambiente de análise</small></span><Settings2 size={17} /></div>
        </div>
      </aside>

      {mobileMenu && <button className="nexus-backdrop" onClick={() => setMobileMenu(false)} aria-label="Fechar menu" />}
      <section className="nexus-main">
        <header className="nexus-topbar">
          <div className="nexus-top-left">
            <button className="nexus-icon-btn mobile-menu-btn" onClick={() => setMobileMenu(true)} aria-label="Abrir menu"><Menu size={20} /></button>
            <div className="breadcrumb">Workspace <span>/</span> <b>{tab === "overview" ? "Visão geral" : tab === "analyzer" ? "Analisador técnico" : "Gestão de risco"}</b></div>
          </div>
          <div className="nexus-top-actions">
            <span className="market-status"><i /> Feed indicativo sob demanda</span>
            <button className="nexus-icon-btn" aria-label="Ajuda"><CircleHelp size={18} /></button>
            <button className="nexus-icon-btn" aria-label="Notificações"><Bell size={18} /></button>
            <div className="top-avatar">N</div>
          </div>
        </header>

        <div className="nexus-content">
          <div className="nexus-page-heading">
            <div>
              <div className="eyebrow"><Sparkles size={13} /> FINANCIAL INTELLIGENCE PLATFORM</div>
              <h1>{tab === "overview" ? "Centro de inteligência" : tab === "analyzer" ? "Análise de mercado" : "Gestão de risco"}</h1>
              <p>{tab === "overview" ? "Seu ambiente de trabalho para decisões orientadas por evidências." : tab === "analyzer" ? "Organize confluências técnicas antes de considerar uma operação." : "Dimensione o risco antes de pensar em uma entrada."}</p>
            </div>
            <div className="heading-date"><span>STATUS DO SISTEMA</span><b><i /> Núcleo inicializado</b></div>
          </div>

          {tab === "overview" && (
            <>
              <div className="nexus-notice"><div className="notice-icon"><CircleAlert size={18} /></div><div><b>Fonte de dados indicativa disponível</b><p>O analisador pode carregar candles fechados sob demanda. A fonte é de terceiros, indicativa e não tem garantia de precisão; confirme preços e spreads na sua corretora. Nenhum dado ausente será inventado.</p></div><button onClick={() => openTab("analyzer")}>Abrir analisador <ArrowUpRight size={15} /></button></div>
              <TradingViewChart
                symbol={symbol.includes(":") ? symbol : "FX:" + symbol.toUpperCase()}
                interval={{ M1: "1", M5: "5", M15: "15", H1: "60", H4: "240", D1: "D" }[timeframe] ?? "240"}
              />
              <div className="nexus-section-title"><div><h2>Painel operacional</h2><p>Indicadores do ambiente de análise</p></div><span className="period-pill">SESSÃO ATUAL <ChevronDown size={14} /></span></div>
              <div className="nexus-metric-grid">
                <Metric icon={<LineChart size={18} />} label="Ativos monitorados" value="0" detail="Aguardando integração" />
                <Metric icon={<Crosshair size={18} />} label="Análises realizadas" value="0" detail="Nenhuma análise nesta sessão" />
                <Metric icon={<Target size={18} />} label="Setups confirmados" value="0" detail="Sem sinais artificiais" />
                <Metric icon={<ShieldCheck size={18} />} label="Risco por operação" value="—" detail="Defina no módulo de risco" />
              </div>
              <div className="nexus-overview-grid">
                <section className="nexus-panel market-panel">
                  <div className="panel-heading"><div><h3>Radar de mercado</h3><p>Lista de ativos para análise</p></div><button className="text-action" onClick={() => openTab("analyzer")}>Analisar ativo <ArrowUpRight size={15} /></button></div>
                  <div className="empty-state"><div className="empty-orbit"><Search size={23} /></div><b>Nenhum ativo conectado</b><p>Adicione uma fonte de cotações ou selecione um ativo no analisador para iniciar.</p><button className="nexus-primary-btn" onClick={() => openTab("analyzer")}>Começar análise <ArrowUpRight size={15} /></button></div>
                </section>
                <section className="nexus-panel status-panel">
                  <div className="panel-heading"><div><h3>Arquitetura NEXUS</h3><p>Componentes previstos para o sistema</p></div><span className="status-dot-label"><i /> MVP</span></div>
                  <div className="module-list">
                    <Module name="Motor de confluência técnica" status="Disponível" done />
                    <Module name="Calculadora de risco" status="Disponível" done />
                    <Module name="Dados de mercado indicativos" status="Sob demanda" />
                    <Module name="Análise por IA / LLM" status="A configurar" />
                    <Module name="Alertas e monitoramento" status="Fase futura" />
                    <Module name="Integração TradingView / corretora" status="Fase futura" />
                  </div>
                </section>
              </div>
              <section className="nexus-panel roadmap-panel">
                <div className="panel-heading"><div><h3>Plano de desenvolvimento</h3><p>Construção modular para evoluir sem refazer a base</p></div><span className="roadmap-count">ETAPA 01 / 05</span></div>
                <div className="roadmap">
                  <RoadmapStep number="01" title="Núcleo analítico" description="Regras, confluências e preservação de capital" active />
                  <RoadmapStep number="02" title="Dados e gráficos" description="Cotações, candles e indicadores confiáveis" />
                  <RoadmapStep number="03" title="Inteligência artificial" description="Interpretação contextual com evidências" />
                  <RoadmapStep number="04" title="Alertas" description="Monitoramento e notificações configuráveis" />
                  <RoadmapStep number="05" title="Integrações" description="TradingView e conectividade autorizada" />
                </div>
              </section>
            </>
          )}

          {tab === "analyzer" && (
            <div className="analyzer-layout">
              <section className="nexus-panel analyzer-panel">
                <div className="panel-heading"><div><h3>Configuração da análise</h3><p>Preencha os dados observados no gráfico. O sistema não presume informações ausentes.</p></div><span className="panel-step">01 — INPUT</span></div>
                <div className="analyzer-fields">
                  <Field label="Ativo / par" value={symbol} onChange={(value) => { setSymbol(value); setTechnicalResult(null); setMarketCandles([]); setMarketDataResult(null); setMultiTimeframeResult(null); setMultiTimeframeSnapshots([]); setSmcResult(null); setCustomIndicatorResults([]); setChartAnnotations([]); setMarketAlerts([]); setMarketAlertsMessage(""); }} placeholder="Ex.: EURUSD" />
                  <label className="nexus-field"><span>Timeframe de referência</span><select value={timeframe} onChange={(event) => { setTimeframe(event.target.value); setTechnicalResult(null); setMarketCandles([]); setMarketDataResult(null); setMultiTimeframeResult(null); setMultiTimeframeSnapshots([]); setSmcResult(null); setCustomIndicatorResults([]); setChartAnnotations([]); setMarketAlerts([]); setMarketAlertsMessage(""); }}>{["H4","H1","M15","M5","M1","D1"].map((item) => <option key={item}>{item}</option>)}</select></label>
                </div>
                <section className="mt-4 space-y-3 rounded-xl border border-border bg-background/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><b className="text-sm">Candles indicativos de mercado</b><p className="text-xs text-muted-foreground">Feed público indicativo · sem chave ou assinatura</p></div>
                    <div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50" onClick={() => void handleLoadMarketData()} disabled={marketDataBusy}>{marketDataBusy ? "Buscando..." : "Carregar período"}</button><button type="button" className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm disabled:opacity-50" onClick={() => void handleLoadMultiTimeframe()} disabled={marketDataBusy}>{marketDataBusy ? "Buscando 4 períodos..." : "Analisar H4/H1/M15/M5"}</button></div>
                  </div>
                  <p className="text-xs text-muted-foreground">Fonte biquote. Dados indicativos de terceiros, sem garantia ou SLA; confirme preços e spreads na sua corretora. Apenas candles fechados entram nos cálculos.</p>
                  {marketDataMessage && <p className="text-sm" role="status">{marketDataMessage}</p>}
                  {multiTimeframeResult && <div className="space-y-3 rounded-lg border border-border p-3">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div><span className="text-muted-foreground">Viés macro</span><b className="block">{multiTimeframeResult.macroBias}</b></div>
                      <div><span className="text-muted-foreground">Viés micro</span><b className="block">{multiTimeframeResult.microBias}</b></div>
                      <div><span className="text-muted-foreground">Resultado</span><b className="block">{multiTimeframeResult.overallBias}</b></div>
                    </div>
                    <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr><th className="pr-3 text-left">Período</th><th className="pr-3 text-left">Estrutura</th><th className="pr-3 text-left">Viés</th><th className="pr-3 text-left">RSI 14</th><th className="text-left">Candles</th></tr></thead><tbody>{multiTimeframeResult.rows.map((row) => <tr key={row.timeframe}><td className="pr-3 py-1">{row.timeframe}</td><td className="pr-3 py-1">{row.structure}</td><td className="pr-3 py-1">{row.bias}</td><td className="pr-3 py-1">{row.rsi14?.toFixed(2) ?? "—"}</td><td className="py-1">{row.candleCount}</td></tr>)}</tbody></table></div>
                    {multiTimeframeResult.warnings.map((warning) => <p key={warning} className="text-xs text-muted-foreground">{warning}</p>)}
                    <p className="text-xs font-medium">Decisão do motor: AGUARDAR · sem sinal automático.</p>
                  </div>}
                  {technicalResult && <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">Estrutura</span><b className="mt-1 block">{technicalResult.marketStructure}</b></div>
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">Candles</span><b className="mt-1 block">{marketCandles.length}</b></div>
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">RSI 14</span><b className="mt-1 block">{technicalResult.indicators[technicalResult.indicators.length - 1]?.rsi14?.toFixed(2) ?? "—"}</b></div>
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">ATR 14</span><b className="mt-1 block">{technicalResult.indicators[technicalResult.indicators.length - 1]?.atr14?.toFixed(5) ?? "—"}</b></div>
                  </div>}
                  {smcResult && <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">BOS / CHOCH</span><b className="mt-1 block">{smcResult.structureBreaks.length}</b></div>
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">Liquidez</span><b className="mt-1 block">{smcResult.liquiditySweeps.length} varreduras</b></div>
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">FVG</span><b className="mt-1 block">{smcResult.fairValueGaps.length}</b></div>
                    <div className="rounded-md border border-border p-2"><span className="text-muted-foreground">Order Blocks</span><b className="mt-1 block">{smcResult.orderBlocks.length}</b></div>
                  </div>}
                  {smcResult && <div className="space-y-1 text-[11px] text-muted-foreground">{smcResult.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div>}
                  {customIndicatorResults.length > 0 && <section className="rounded-lg border border-border p-3">
                    <h3 className="text-sm font-semibold">Indicadores personalizados · {marketCandlesTimeframe}</h3>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">{customIndicatorResults.map((indicator) => <div key={indicator.name} className="flex items-center justify-between rounded-md bg-background p-2 text-xs">
                      <span><b>{indicator.name}</b><span className="ml-2 text-muted-foreground">{indicator.expression}</span></span>
                      <b className="tabular-nums">{indicator.latestValue === null ? "—" : indicator.latestValue.toFixed(5)}</b>
                    </div>)}</div>
                  </section>}
                  {technicalResult && <NexusCandlestickChart candles={marketCandles} analysis={technicalResult} symbol={symbol} timeframe={marketCandlesTimeframe} smc={smcResult} annotations={chartAnnotations} />}
                  {marketCandles.length > 0 && <section className="space-y-3 rounded-lg border border-border p-3">
                    <div>
                      <h3 className="text-sm font-semibold">Alertas técnicos do NEXUS</h3>
                      <p className="text-xs text-muted-foreground">Verificação sob demanda dos candles fechados: cruzamentos da EMA20 e entradas do RSI14 acima de 70 ou abaixo de 30. Não depende dos alertas pagos do TradingView.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={marketAlertsBusy || !marketDataResult} onClick={() => void handleGenerateMarketAlerts()} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                        {marketAlertsBusy ? "Verificando..." : "Gerar alertas agora"}
                      </button>
                      <button type="button" disabled={marketAlertsBusy} onClick={() => void handleRefreshMarketAlerts()} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">
                        Atualizar histórico
                      </button>
                    </div>
                    {marketAlertsMessage && <p role="status" className="text-xs text-muted-foreground">{marketAlertsMessage}</p>}
                    {marketAlerts.length > 0 ? <ul className="divide-y divide-border">
                      {marketAlerts.map((alert) => <li key={alert.id} className="space-y-1 py-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <b>{alert.title}</b>
                          <span className="rounded border border-border px-2 py-1">{alert.direction === "bullish" ? "Viés de alta" : "Viés de baixa"}</span>
                        </div>
                        <p className="text-muted-foreground">{alert.symbol} · {alert.timeframe} · candle {new Date(alert.candle_time).toLocaleString("pt-BR")}</p>
                        <p>{alert.rationale}</p>
                        <p className="text-muted-foreground">Fechamento: {Number(alert.close).toFixed(5)} · Indicador: {Number(alert.indicator_value).toFixed(5)}</p>
                        <p className="text-[11px] text-muted-foreground">{alert.disclaimer}</p>
                      </li>)}
                    </ul> : <p className="text-xs text-muted-foreground">Nenhum alerta salvo para este ativo e período. Gere alertas após carregar candles atualizados.</p>}
                    <p className="text-[11px] text-muted-foreground">Feed biquote indicativo, qualidade não verificada e sem garantia de preço de execução. Alertas informativos; não são recomendação nem ordem de compra/venda.</p>
                  </section>}
                  {marketCandles.length > 0 && <section className="space-y-3 rounded-lg border border-border p-3">
                    <div><h3 className="text-sm font-semibold">Anotações manuais do gráfico</h3><p className="text-xs text-muted-foreground">Salve linhas horizontais, zonas de preço ou uma linha de tendência entre o primeiro e o último candle carregado. As anotações ficam privadas na sua conta.</p></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs">Tipo de anotação
                        <select value={annotationType} onChange={(event) => setAnnotationType(event.target.value as "horizontal_line" | "price_zone" | "trendline")} className="rounded-md border border-border bg-background px-3 py-2 text-sm">
                          <option value="horizontal_line">Linha horizontal</option>
                          <option value="price_zone">Zona de preço</option>
                          <option value="trendline">Linha de tendência</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs">Rótulo
                        <input value={annotationLabel} onChange={(event) => setAnnotationLabel(event.target.value)} maxLength={60} placeholder="Ex.: suporte principal" className="rounded-md border border-border bg-background px-3 py-2 text-sm"/>
                      </label>
                      {annotationType === "horizontal_line" && <label className="grid gap-1 text-xs">Preço
                        <input type="number" step="any" value={annotationPrice} onChange={(event) => setAnnotationPrice(event.target.value)} placeholder="Ex.: 1.08500" className="rounded-md border border-border bg-background px-3 py-2 text-sm"/>
                      </label>}
                      {annotationType === "price_zone" && <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1 text-xs">Limite inferior<input type="number" step="any" value={annotationLow} onChange={(event) => setAnnotationLow(event.target.value)} className="rounded-md border border-border bg-background px-3 py-2 text-sm"/></label>
                        <label className="grid gap-1 text-xs">Limite superior<input type="number" step="any" value={annotationHigh} onChange={(event) => setAnnotationHigh(event.target.value)} className="rounded-md border border-border bg-background px-3 py-2 text-sm"/></label>
                      </div>}
                      {annotationType === "trendline" && <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1 text-xs">Preço inicial<input type="number" step="any" value={annotationStartPrice} onChange={(event) => setAnnotationStartPrice(event.target.value)} className="rounded-md border border-border bg-background px-3 py-2 text-sm"/></label>
                        <label className="grid gap-1 text-xs">Preço final<input type="number" step="any" value={annotationEndPrice} onChange={(event) => setAnnotationEndPrice(event.target.value)} className="rounded-md border border-border bg-background px-3 py-2 text-sm"/></label>
                      </div>}
                    </div>
                    <button type="button" disabled={annotationBusy} onClick={() => void handleSaveAnnotation()} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{annotationBusy ? "Salvando..." : "Salvar anotação no gráfico"}</button>
                    {annotationMessage && <p role="status" className="text-xs text-muted-foreground">{annotationMessage}</p>}
                    <ul className="divide-y divide-border">{chartAnnotations.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                      <span>{item.annotation.label || "Anotação"} · {item.annotation.type === "horizontal_line" ? "linha em " + item.annotation.price : item.annotation.type === "price_zone" ? "zona " + item.annotation.low + "–" + item.annotation.high : "tendência " + item.annotation.start.price + " → " + item.annotation.end.price}</span>
                      <button type="button" disabled={annotationBusy} onClick={() => void handleDeleteAnnotation(item.id)} className="rounded-md border border-border px-2 py-1 disabled:opacity-50">Remover</button>
                    </li>)}</ul>
                  </section>}
                  <p className="text-[11px] text-muted-foreground">Market data by <a href="https://biquote.io" target="_blank" rel="noreferrer" className="underline">biquote</a> · volume não disponível pode aparecer como ausente.</p>
                </section>
                <div className="nexus-subheading"><span>Direção em avaliação</span><small>Não representa recomendação</small></div>
                <div className="side-selector">
                  <button className={side === "BUY" ? "selected buy" : ""} onClick={() => { setSide("BUY"); setAnalyzed(false); }}><TrendingUp size={17} /> Compra (BUY)</button>
                  <button className={side === "SELL" ? "selected sell" : ""} onClick={() => { setSide("SELL"); setAnalyzed(false); }}><TrendingDown size={17} /> Venda (SELL)</button>
                </div>
                <div className="nexus-subheading"><span>Checklist de confluências</span><small>{confluences}/6 identificadas</small></div>
                <div className="confluence-list">
                  {(Object.keys(criteriaLabels) as Criteria[]).map((key) => (
                    <label className={`confluence-item ${checked[key] ? "is-checked" : ""}`} key={key}>
                      <input type="checkbox" checked={checked[key]} onChange={(event) => { setChecked((prev) => ({ ...prev, [key]: event.target.checked })); setAnalyzed(false); }} />
                      <span className="custom-check">{checked[key] && <Check size={13} />}</span>
                      <span>{criteriaLabels[key]}</span>
                      <CircleHelp size={15} className="criterion-help" />
                    </label>
                  ))}
                </div>
                <div className="nexus-subheading"><span>Consultar biblioteca privada</span><small>Busca textual · sem API paga</small></div>
                <label className="nexus-field"><span>Pergunta ou conceito técnico</span><textarea className="min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={knowledgeQuestion} onChange={(event) => setKnowledgeQuestion(event.target.value)} maxLength={500} placeholder="Ex.: Quais condições confirmam um CHOCH segundo os materiais enviados?" /></label>
                {knowledgeSearchMessage && <p className="text-xs text-muted-foreground" role="status">{knowledgeSearchMessage}</p>}
                {knowledgeEvidence.length > 0 && <div className="space-y-2 rounded-lg border border-border p-3">{knowledgeEvidence.map((item) => <div key={item.passage_id} className="border-b border-border pb-2 last:border-0 last:pb-0"><b className="text-xs">{item.document_title}</b><p className="mt-1 text-xs text-muted-foreground">{item.original_name}{item.page_number ? " · página " + item.page_number : ""}</p><p className="mt-1 text-sm">{item.passage_text}</p></div>)}</div>}
                <div className="analyzer-footnote"><ShieldCheck size={16} /> Marque apenas critérios confirmados visualmente. Referências de livros são contexto documental, não confirmação de mercado.</div>
                <button className="nexus-primary-btn analyze-btn" onClick={() => void handleEvaluate()} disabled={marketDataBusy}><BrainCircuit size={17} /> {marketDataBusy ? "Aguarde os candles..." : "Avaliar confluências"} <ArrowUpRight size={16} /></button>
              </section>
              <aside className="nexus-panel result-panel">
                <div className="panel-heading"><div><h3>Resultado do motor</h3><p>Leitura baseada no checklist informado</p></div><span className="panel-step">02 — OUTPUT</span></div>
                {!analyzed ? (
                  <div className="result-placeholder"><div className="result-symbol"><BrainCircuit size={26} /></div><b>Aguardando avaliação</b><p>Selecione os critérios confirmados e execute a avaliação para visualizar o nível de confluência.</p></div>
                ) : (
                  <div className={`analysis-result ${analysisStatus}`}>
                    {auditMessage && <p className="mb-3 text-xs text-muted-foreground">{auditMessage}</p>}
                    <div className="result-status-label">RESULTADO PRELIMINAR</div>
                    <div className="result-verdict">{analysisStatus === "strong" ? "CONFLUÊNCIA ALTA" : analysisStatus === "watch" ? "EM OBSERVAÇÃO" : "AGUARDAR"}</div>
                    <p>{analysisStatus === "strong" ? "Os critérios essenciais e múltiplas confluências foram marcados. Ainda é necessária validação independente do gráfico e do risco." : analysisStatus === "watch" ? "Há sinais parciais de alinhamento, mas ainda não existe confirmação suficiente para considerar uma operação." : "Os critérios essenciais não estão completos. Preserve o capital e aguarde novas evidências."}</p>
                    <div className="result-divider" />
                    <div className="result-stat"><span>Ativo</span><b>{symbol.toUpperCase() || "—"}</b></div>
                    <div className="result-stat"><span>Direção em avaliação</span><b>{side}</b></div>
                    <div className="result-stat"><span>Timeframe selecionado</span><b>{timeframe}</b></div>
                    <div className="result-stat"><span>Confluências</span><b>{confluences} / 6</b></div>
                    <div className="result-warning"><CircleAlert size={16} /> Não há preço de entrada, stop ou alvo calculado. Nenhum dado de mercado foi conectado.</div>
                  </div>
                )}
                <div className="result-legend"><span><i className="legend-green" /> Confirmado pelo usuário</span><span><i className="legend-gray" /> Não confirmado</span></div>
              </aside>
            </div>
          )}

          {tab === "risk" && (
            <div className="risk-layout">
              <section className="nexus-panel risk-form">
                <div className="panel-heading"><div><h3>Calculadora de posição</h3><p>Estimativa matemática com os parâmetros informados por você.</p></div><span className="panel-step">RISK ENGINE</span></div>
                <div className="risk-fields">
                  <Field label="Saldo da conta" value={balance} onChange={setBalance} placeholder="Ex.: 100" suffix="USD" type="number" min={0} step={0.01} />
                  <Field label="Risco por operação" value={riskPercent} onChange={setRiskPercent} placeholder="1" suffix="%" type="number" min={0.01} max={100} step={0.01} />
                  <Field label="Distância do stop" value={stopPips} onChange={setStopPips} placeholder="20" suffix="pips" type="number" min={0.01} step={0.1} />
                  <Field label="Valor do pip por lote" value={pipValue} onChange={setPipValue} placeholder="Informe o valor correto" suffix="USD / lote" type="number" min={0.000001} step={0.01} />
                </div>
                <div className="risk-note"><CircleAlert size={16} /> O valor do pip varia conforme o par, moeda da conta e tamanho do contrato. Confirme esse dado na sua corretora antes de usar o resultado.</div>
              </section>
              <aside className="nexus-panel risk-output">
                <div className="panel-heading"><div><h3>Dimensionamento estimado</h3><p>Resultado dos parâmetros atuais</p></div><Gauge size={19} /></div>
                <div className="risk-main-number"><span>Risco financeiro máximo</span><strong>{positionSize ? `$ ${riskCash.toFixed(2)}` : "—"}</strong></div>
                <div className="risk-result-row"><span>Tamanho estimado da posição</span><b>{positionSize ? `${lotSize.toFixed(3)} lotes` : "—"}</b></div>
                <div className="risk-result-row"><span>Percentual de risco</span><b>{positionSize ? `${Number(riskPercent)}%` : "—"}</b></div>
                <div className="risk-result-row"><span>Stop informado</span><b>{positionSize ? `${Number(stopPips)} pips` : "—"}</b></div>
                <div className="risk-disclaimer"><ShieldCheck size={17} /> Cálculo educativo. Não envia ordens e não substitui a conferência dos parâmetros do contrato.</div>
              </aside>
            </div>
          )}
          <footer className="nexus-footer"><span>© 2026 NEXUS Market AI</span><span>ANALYTICS WORKSPACE <i /> BUILD 0.1.0</span></footer>
        </div>
      </section>
    </main>
    </NexusAuthGate>
  );
}

function Metric({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="nexus-metric"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{detail}</small></div>;
}
function Module({ name, status, done = false }: { name: string; status: string; done?: boolean }) {
  return <div className="module-row"><span className={done ? "module-check done" : "module-check"}>{done ? <Check size={12} /> : <span />}</span><b>{name}</b><small className={done ? "module-ready" : ""}>{status}</small></div>;
}
function RoadmapStep({ number, title, description, active = false }: { number: string; title: string; description: string; active?: boolean }) {
  return <div className={`roadmap-step ${active ? "active" : ""}`}><span>{number}</span><b>{title}</b><small>{description}</small></div>;
}
function LayersIcon() { return <SlidersHorizontal size={16} />; }
