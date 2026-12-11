import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { NexusAuthGate } from "@/components/nexus/NexusAuthGate";
import {
  createCustomIndicator,
  deleteCustomIndicator,
  listCustomIndicators,
} from "@/lib/nexus-library";
import {
  CUSTOM_INDICATOR_KINDS,
  type CustomIndicatorKind,
  type CustomIndicatorRecord,
} from "@/lib/nexus-indicators";

export const Route = createFileRoute("/indicators")({ component: IndicatorsPage });

const descriptions: Record<CustomIndicatorKind, string> = {
  SMA: "Média móvel simples aplicada ao fechamento.",
  EMA: "Média móvel exponencial aplicada ao fechamento.",
  RSI: "Índice de força relativa aplicado ao fechamento.",
  ATR: "Amplitude verdadeira média calculada com OHLC.",
};

function IndicatorsPage() {
  const [items, setItems] = useState<CustomIndicatorRecord[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CustomIndicatorKind>("SMA");
  const [period, setPeriod] = useState("20");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    setLoading(true);
    try {
      setItems(await listCustomIndicators());
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar os indicadores.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const numericPeriod = Number(period);
      await createCustomIndicator(name, {
        kind,
        period: numericPeriod,
        source: kind === "ATR" ? "ohlc" : "close",
      });
      setName("");
      await refresh();
      setMessage("Indicador validado e salvo na sua biblioteca privada.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar o indicador.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: CustomIndicatorRecord) {
    setBusy(true);
    setMessage("");
    try {
      await deleteCustomIndicator(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setMessage("Indicador removido da sua biblioteca.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível remover o indicador.");
    } finally {
      setBusy(false);
    }
  }

  return <NexusAuthGate>
    <main className="min-h-screen bg-background px-5 py-8 text-foreground md:px-10">
      <div className="mx-auto max-w-4xl space-y-7">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 text-sm font-medium text-primary">NEXUS · INDICADORES</div>
            <h1 className="text-3xl font-semibold tracking-tight">Biblioteca de indicadores</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Crie indicadores personalizados escolhendo um cálculo seguro e seu período. As fórmulas são declarativas; nenhum código enviado pelo usuário é executado.</p>
          </div>
          <Link to="/" className="rounded-lg border border-border px-3 py-2 text-sm">Voltar ao analisador</Link>
        </header>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold">Criar indicador</h2>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <label className="grid gap-1 text-sm">Nome
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required placeholder="Ex.: EMA 50" className="rounded-md border border-border bg-background px-3 py-2"/>
            </label>
            <label className="grid gap-1 text-sm">Cálculo
              <select value={kind} onChange={(event) => setKind(event.target.value as CustomIndicatorKind)} className="rounded-md border border-border bg-background px-3 py-2">
                {CUSTOM_INDICATOR_KINDS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Período (2 a 200)
              <input type="number" min={2} max={200} step={1} value={period} onChange={(event) => setPeriod(event.target.value)} required className="rounded-md border border-border bg-background px-3 py-2"/>
            </label>
            <div className="rounded-md border border-border bg-background p-3 text-sm">
              <b>{kind}({kind === "ATR" ? "ohlc" : "close"}, {period || "—"})</b>
              <p className="mt-1 text-xs text-muted-foreground">{descriptions[kind]}</p>
              <p className="mt-1 text-xs text-muted-foreground">Versão 1.0.0 · validação determinística · sem execução de scripts.</p>
            </div>
            <div className="sm:col-span-2">
              <button disabled={busy} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Salvando..." : "Validar e salvar indicador"}</button>
            </div>
          </form>
        </section>

        {message && <p role="status" className="rounded-lg border border-border p-3 text-sm">{message}</p>}

        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border p-5">
            <h2 className="font-semibold">Meus indicadores</h2>
            <p className="mt-1 text-sm text-muted-foreground">As definições são privadas e protegidas pelas políticas RLS do Supabase.</p>
          </div>
          {loading ? <p className="p-6 text-sm text-muted-foreground">Carregando...</p>
            : items.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Nenhum indicador salvo ainda.</p>
            : <ul className="divide-y divide-border">{items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <b className="text-sm">{item.name}</b>
                <p className="mt-1 text-xs text-muted-foreground">{item.source_code} · v{item.version} · validado</p>
              </div>
              <button type="button" disabled={busy} onClick={() => void remove(item)} className="rounded-md border border-border px-3 py-2 text-xs disabled:opacity-50">Remover</button>
            </li>)}</ul>}
        </section>
      </div>
    </main>
  </NexusAuthGate>;
}
