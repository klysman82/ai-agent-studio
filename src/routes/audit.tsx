import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { NexusAuthGate } from "@/components/nexus/NexusAuthGate";
import { ClipboardList, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { getPatternLearningSummary, listAnalysisHistory, recordAnalysisOutcome } from "@/lib/nexus-library";
import type { MarketDataSnapshot } from "@/lib/nexus-learning";

export const Route = createFileRoute("/audit")({ component: AuditPage });
type Run = { id: string; symbol: string; decision: "BUY" | "SELL" | "AGUARDAR"; decision_rationale: string; created_at: string; market_evidence?: { marketDataSnapshot?: MarketDataSnapshot | null; marketDataSnapshots?: MarketDataSnapshot[] } | null; nexus_analysis_outcomes: { outcome: string; outcome_source: string; is_verified: boolean; review_horizon: string; reviewed_at: string }[] };

function AuditPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [patterns, setPatterns] = useState<{patternKey:string;sampleSize:number;resolvedSampleSize:number;targetHits:number;invalidations:number;neither:number;unresolved:number;observedTargetRate:number|null;state:string;warning:string}[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  async function refresh() {
    setLoading(true);
    try { const [history, patternRows] = await Promise.all([listAnalysisHistory(), getPatternLearningSummary()]); setRuns((history ?? []) as Run[]); setPatterns(patternRows); setNotice(""); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Não foi possível consultar o histórico."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  async function review(runId: string, form: HTMLFormElement) {
    const values = new FormData(form);
    setBusy(runId); setNotice("");
    try {
      await recordAnalysisOutcome({ analysisId: runId, reviewHorizon: String(values.get("horizon") || "24h"), outcome: String(values.get("outcome") || "unavailable") as "target_hit" | "invalidation_hit" | "neither" | "ambiguous" | "unavailable" });
      setNotice("Resultado posterior registrado sem alterar a análise original."); await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Falha ao registrar resultado."); }
    finally { setBusy(null); }
  }
  return <NexusAuthGate><main className="min-h-screen bg-background px-5 py-8 text-foreground md:px-10"><div className="mx-auto max-w-5xl space-y-7">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary"><ClipboardList size={16}/> NEXUS AUDIT</div><h1 className="text-3xl font-semibold tracking-tight">Auditoria e aprendizado</h1><p className="mt-2 text-sm text-muted-foreground">Registre revisões manuais sem reescrever as análises originais. Elas não são confirmadas pelo mercado automaticamente.</p></div><button onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><RefreshCw size={15}/> Atualizar</button></header>
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4"><ShieldCheck size={20} className="mt-0.5 text-primary"/><p className="text-sm text-muted-foreground">O histórico é privado por usuário. Relatos manuais ficam identificados como não verificados e nunca alimentam as estatísticas de aprendizagem. Apenas resultados confirmados por um serviço confiável poderão contar.</p></div>
    {notice && <p role="status" className="rounded-lg border border-border p-3 text-sm">{notice}</p>}
    <section className="overflow-hidden rounded-xl border border-border bg-card"><div className="border-b border-border p-5"><h2 className="font-semibold">Padrões confirmados por dados confiáveis</h2><p className="mt-1 text-sm text-muted-foreground">Estatísticas descritivas dos resultados registrados. Não são sinais nem regras ativas.</p></div>{patterns.length === 0 ? <p className="p-5 text-sm text-muted-foreground">Ainda não há padrões com resultados suficientes para resumir.</p> : <ul className="divide-y divide-border">{patterns.map((pattern) => <li key={pattern.patternKey} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-sm">{pattern.patternKey}</b><p className="text-xs text-muted-foreground">{pattern.resolvedSampleSize} resultados resolvidos de {pattern.sampleSize} observações · {pattern.targetHits} alvos · {pattern.invalidations} invalidações · {pattern.neither} sem alvo/invalidação · {pattern.unresolved} inconclusivos</p></div><div className="text-right"><b className="text-sm">{pattern.observedTargetRate === null ? "—" : (pattern.observedTargetRate * 100).toFixed(1) + "%"}</b><p className="text-xs text-muted-foreground">{pattern.state === "recurring_candidate" ? "Candidato recorrente" : "Observação"}</p></div></li>)}</ul>}<p className="px-5 pb-4 text-xs text-muted-foreground">Uma frequência observada não comprova vantagem estatística. Backtest, custos e validação fora da amostra ainda são necessários.</p></section>
    <section className="overflow-hidden rounded-xl border border-border bg-card"><div className="border-b border-border p-5"><h2 className="font-semibold">Histórico de análises</h2><p className="mt-1 text-sm text-muted-foreground">Até 100 análises mais recentes.</p></div>
    {loading ? <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" size={17}/> Carregando histórico...</div> : runs.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Nenhuma análise auditável foi salva ainda. O registro automático será ligado ao fluxo principal do analisador na próxima integração.</div> :
    <ul className="divide-y divide-border">{runs.map((run) => { const reviewedHorizons = new Set((run.nexus_analysis_outcomes ?? []).map((item) => item.review_horizon)); const marketSnapshots = [...(run.market_evidence?.marketDataSnapshot ? [run.market_evidence.marketDataSnapshot] : []), ...(run.market_evidence?.marketDataSnapshots ?? [])]; return <li key={run.id} className="space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{run.symbol}</b><span className="ml-2 rounded-full border border-border px-2 py-1 text-xs">{run.decision}</span><p className="mt-1 text-xs text-muted-foreground">{new Date(run.created_at).toLocaleString("pt-BR")}</p></div><span className="text-xs text-muted-foreground">{reviewedHorizons.size > 0 ? "Revisões registradas" : "Aguardando revisão"}</span></div>
      <p className="text-sm text-muted-foreground">{run.decision_rationale}</p>
      {marketSnapshots.length > 0 && <details className="rounded-lg border border-border bg-background/50 p-3">
        <summary className="cursor-pointer text-sm font-medium">Dados de mercado arquivados · {marketSnapshots.length} série(s)</summary>
        <div className="mt-3 space-y-4 text-xs text-muted-foreground">
          {marketSnapshots.map((snapshot) => <section key={snapshot.timeframe} className="space-y-2">
            <b className="text-foreground">{snapshot.symbol} · {snapshot.timeframe} · {snapshot.candles.length} candles</b>
            <p>Fonte: {snapshot.providerName} · qualidade: {snapshot.quality}</p>
            <p>Coletado: {new Date(snapshot.fetchedAt).toLocaleString("pt-BR")} · último candle: {new Date(snapshot.dataTimestamp).toLocaleString("pt-BR")}</p>
            <p>Snapshot íntegro arquivado. Amostra dos cinco candles mais recentes:</p>
            <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th className="pr-3">Horário</th><th className="pr-3">Abertura</th><th className="pr-3">Máxima</th><th className="pr-3">Mínima</th><th className="pr-3">Fechamento</th><th>Volume</th></tr></thead><tbody>{snapshot.candles.slice(-5).map((candle) => <tr key={candle.time}><td className="pr-3">{new Date(candle.time).toLocaleString("pt-BR")}</td><td className="pr-3">{candle.open}</td><td className="pr-3">{candle.high}</td><td className="pr-3">{candle.low}</td><td className="pr-3">{candle.close}</td><td>{candle.volume ?? "—"}</td></tr>)}</tbody></table></div>
            {snapshot.warnings.map((warning) => <p key={warning}>Aviso: {warning}</p>)}
          </section>)}
        </div>
      </details>}
      {(["24h", "48h", "5d"] as const).filter((horizon) => !reviewedHorizons.has(horizon)).map((horizon) => <form key={horizon} className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void review(run.id, event.currentTarget); }}>
        <input type="hidden" name="horizon" value={horizon}/>
        <span className="text-xs text-muted-foreground">{horizon === "24h" ? "24 horas" : horizon === "48h" ? "48 horas" : "5 dias"}</span>
        <label className="grid gap-1 text-xs text-muted-foreground">Relato manual do resultado<select name="outcome" className="rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground"><option value="target_hit">Alvo atingido</option><option value="invalidation_hit">Invalidação atingida</option><option value="neither">Nenhum dos dois</option><option value="ambiguous">Ambíguo</option><option value="unavailable">Dados indisponíveis</option></select></label>
        <button disabled={busy === run.id} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{busy === run.id ? "Salvando..." : "Registrar relato"}</button>
      </form>)}
      {(run.nexus_analysis_outcomes ?? []).map((item) => <p key={item.review_horizon} className="text-xs text-muted-foreground">Relato manual: {item.outcome} · horizonte {item.review_horizon} · não verificado</p>)}
    </li>; })}</ul>}</section>
  </div></main></NexusAuthGate>;
}
