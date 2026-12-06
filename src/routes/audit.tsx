import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ClipboardList, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { getPatternLearningSummary, listAnalysisHistory, recordAnalysisOutcome } from "@/lib/nexus-library";

export const Route = createFileRoute("/audit")({ component: AuditPage });
type Run = { id: string; symbol: string; decision: "BUY" | "SELL" | "AGUARDAR"; decision_rationale: string; created_at: string; nexus_analysis_outcomes: { outcome: string; review_horizon: string; reviewed_at: string }[] };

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
  return <main className="min-h-screen bg-background px-5 py-8 text-foreground md:px-10"><div className="mx-auto max-w-5xl space-y-7">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary"><ClipboardList size={16}/> NEXUS AUDIT</div><h1 className="text-3xl font-semibold tracking-tight">Auditoria e aprendizado</h1><p className="mt-2 text-sm text-muted-foreground">Revise resultados reais sem reescrever as decisões originais.</p></div><button onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><RefreshCw size={15}/> Atualizar</button></header>
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4"><ShieldCheck size={20} className="mt-0.5 text-primary"/><p className="text-sm text-muted-foreground">O histórico é privado por usuário. Resultados não confirmados devem permanecer como ambíguos ou indisponíveis; não serão contabilizados como acerto.</p></div>
    {notice && <p role="status" className="rounded-lg border border-border p-3 text-sm">{notice}</p>}
    <section className="overflow-hidden rounded-xl border border-border bg-card"><div className="border-b border-border p-5"><h2 className="font-semibold">Padrões repetitivos observados</h2><p className="mt-1 text-sm text-muted-foreground">Estatísticas descritivas dos resultados registrados. Não são sinais nem regras ativas.</p></div>{patterns.length === 0 ? <p className="p-5 text-sm text-muted-foreground">Ainda não há padrões com resultados suficientes para resumir.</p> : <ul className="divide-y divide-border">{patterns.map((pattern) => <li key={pattern.patternKey} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-sm">{pattern.patternKey}</b><p className="text-xs text-muted-foreground">{pattern.resolvedSampleSize} resultados resolvidos de {pattern.sampleSize} observações · {pattern.targetHits} alvos · {pattern.invalidations} invalidações · {pattern.neither} sem alvo/invalidação · {pattern.unresolved} inconclusivos</p></div><div className="text-right"><b className="text-sm">{pattern.observedTargetRate === null ? "—" : (pattern.observedTargetRate * 100).toFixed(1) + "%"}</b><p className="text-xs text-muted-foreground">{pattern.state === "recurring_candidate" ? "Candidato recorrente" : "Observação"}</p></div></li>)}</ul>}<p className="px-5 pb-4 text-xs text-muted-foreground">Uma frequência observada não comprova vantagem estatística. Backtest, custos e validação fora da amostra ainda são necessários.</p></section>
    <section className="overflow-hidden rounded-xl border border-border bg-card"><div className="border-b border-border p-5"><h2 className="font-semibold">Histórico de análises</h2><p className="mt-1 text-sm text-muted-foreground">Até 100 análises mais recentes.</p></div>
    {loading ? <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" size={17}/> Carregando histórico...</div> : runs.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Nenhuma análise auditável foi salva ainda. O registro automático será ligado ao fluxo principal do analisador na próxima integração.</div> :
    <ul className="divide-y divide-border">{runs.map((run) => { const reviewed = run.nexus_analysis_outcomes?.length > 0; return <li key={run.id} className="space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{run.symbol}</b><span className="ml-2 rounded-full border border-border px-2 py-1 text-xs">{run.decision}</span><p className="mt-1 text-xs text-muted-foreground">{new Date(run.created_at).toLocaleString("pt-BR")}</p></div><span className="text-xs text-muted-foreground">{reviewed ? "Resultado registrado" : "Aguardando revisão"}</span></div>
      <p className="text-sm text-muted-foreground">{run.decision_rationale}</p>
      {!reviewed && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void review(run.id, event.currentTarget); }}>
        <label className="grid gap-1 text-xs text-muted-foreground">Horizonte<select name="horizon" className="rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground"><option value="24h">24 horas</option><option value="48h">48 horas</option><option value="5d">5 dias</option><option value="custom">Personalizado</option></select></label>
        <label className="grid gap-1 text-xs text-muted-foreground">Resultado<select name="outcome" className="rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground"><option value="target_hit">Alvo atingido</option><option value="invalidation_hit">Invalidação atingida</option><option value="neither">Nenhum dos dois</option><option value="ambiguous">Ambíguo</option><option value="unavailable">Dados indisponíveis</option></select></label>
        <button disabled={busy === run.id} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{busy === run.id ? "Salvando..." : "Registrar revisão"}</button>
      </form>}
      {reviewed && <p className="text-xs text-muted-foreground">Resultado: {run.nexus_analysis_outcomes[0].outcome} · horizonte {run.nexus_analysis_outcomes[0].review_horizon}</p>}
    </li>; })}</ul>}</section>
  </div></main>;
}
