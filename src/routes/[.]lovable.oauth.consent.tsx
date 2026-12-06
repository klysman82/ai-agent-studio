import { createFileRoute, redirect } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { pageMeta } from "@/lib/page-meta";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}
function text(value: unknown): string { return typeof value === "string" ? value : ""; }
function redirectTarget(value: unknown) {
  const data = record(value);
  return text(data["redirect_url"]) || text(data["redirect_to"]);
}

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: text(s["authorization_id"]) }),
  head: () => pageMeta("Autorizar conexão · Agent Dream Foundry", "Revise e autorize o acesso de um assistente ao Agent Dream Foundry."),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("Solicitação de conexão ausente.");
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error("Não foi possível verificar sua conta.");
    if (!data.session) throw redirect({ to: "/login", search: { next: location.pathname + location.searchStr + location.hash } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.searchStr).get("authorization_id");
    if (!id) throw new Error("Solicitação de conexão ausente.");
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
    if (error) throw new Error("Esta solicitação está inválida ou expirou. Inicie a conexão novamente no assistente.");
    const immediate = redirectTarget(data);
    if (immediate && !record(data)["client"]) throw redirect({ href: immediate });
    const { data: sessionData } = await supabase.auth.getSession();
    return { details: data, email: sessionData.session?.user.email ?? "" };
  },
  pendingComponent: () => <main className="p-6 text-muted-foreground" role="status">Carregando solicitação…</main>,
  errorComponent: ({ error }) => <main className="flex min-h-screen items-center justify-center bg-background px-6"><section className="max-w-md"><h1 className="font-display text-2xl">Não foi possível conectar</h1><p role="alert" className="mt-4 text-muted-foreground">{error instanceof Error ? error.message : "Não foi possível carregar a solicitação."}</p><Button variant="outline" className="mt-6" asChild><a href="/">Voltar ao início</a></Button></section></main>,
  component: Consent,
});

function Consent() {
  const { details, email } = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const data = record(details);
  const client = record(data["client"]);
  const clientName = text(client["name"]) || text(client["client_name"]) || "Assistente";
  const uri = text(data["redirect_uri"]) || text(client["redirect_uri"]);
  const scopeValue = data["scopes"] ?? data["scope"];
  const scopes = Array.isArray(scopeValue) ? scopeValue.filter((s): s is string => typeof s === "string") : text(scopeValue).split(" ").filter(Boolean);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function decide(approve: boolean) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const { data: result, error: failure } = approve
        ? await supabase.auth.oauth.approveAuthorization(authorization_id)
        : await supabase.auth.oauth.denyAuthorization(authorization_id);
      if (failure) throw failure;
      const target = redirectTarget(result);
      if (!target) throw new Error("Resposta de conexão incompleta.");
      window.location.assign(target);
    } catch {
      setError(approve ? "Não foi possível autorizar. Tente novamente." : "Não foi possível cancelar a conexão. Tente novamente.");
    } finally { pending.current = false; setBusy(false); }
  }

  return <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
    <section className="w-full max-w-lg space-y-6">
      <h1 className="font-display text-2xl font-medium break-words">Conectar {clientName} ao Agent Dream Foundry</h1>
      <p className="text-muted-foreground">Isso permite que {clientName} use este aplicativo em seu nome.</p>
      <dl className="space-y-3 text-sm"><div><dt className="text-muted-foreground">Sua conta</dt><dd className="break-all">{email}</dd></div><div><dt className="text-muted-foreground">Destino verificado da conexão</dt><dd className="break-all">{uri || "Não informado"}</dd></div></dl>
      {scopes.length > 0 && <ul className="space-y-2 text-sm">{scopes.map((scope) => <li key={scope}>{scope === "email" ? "Compartilhar seu endereço de e-mail" : scope === "profile" ? "Compartilhar seu perfil básico" : scope === "openid" ? "Confirmar sua identidade" : `Permissão adicional solicitada: ${scope}`}</li>)}</ul>}
      <div className="border-y border-border py-4 text-sm"><p>Consultar o estado atual da página do futuro agente de IA.</p><p className="mt-3 text-muted-foreground">Esta conexão não ignora as permissões do aplicativo nem suas regras de acesso.</p></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => decide(true)}>{busy ? "Aguarde…" : "Permitir conexão"}</Button><Button variant="outline" disabled={busy} onClick={() => decide(false)}>Cancelar conexão</Button></div>
    </section>
  </main>;
}