import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { nexusSupabase } from "@/integrations/supabase/nexusClient";

export function NexusAuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [configurationError, setConfigurationError] = useState("");

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const client = nexusSupabase;
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (active) {
          setUser(session?.user ?? null);
          setLoading(false);
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();

      void client.auth.getSession().then(({ data: sessionData, error }) => {
        if (!active) return;
        if (error) throw error;
        setUser(sessionData.session?.user ?? null);
        setLoading(false);
      }).catch((error: unknown) => {
        if (!active) return;
        setConfigurationError(error instanceof Error ? error.message : "Não foi possível conectar ao Supabase externo do NEXUS.");
        setLoading(false);
      });
    } catch (error) {
      setConfigurationError(error instanceof Error ? error.message : "Configure as variáveis do Supabase externo do NEXUS.");
      setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const client = nexusSupabase;
      const result = mode === "login"
        ? await client.auth.signInWithPassword({ email: email.trim(), password })
        : await client.auth.signUp({ email: email.trim(), password });
      if (result.error) throw result.error;
      setPassword("");
      if (mode === "signup" && !result.data.session) {
        setMessage("Cadastro iniciado. Confira seu e-mail para confirmar a conta e depois entre no NEXUS.");
      } else {
        setMessage("Acesso ao NEXUS autorizado.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível autenticar no NEXUS.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      const { error } = await nexusSupabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível encerrar a sessão.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-xl p-8 text-sm text-muted-foreground">Verificando acesso seguro ao NEXUS...</div>;
  }

  if (configurationError) {
    return <section className="mx-auto my-8 max-w-xl rounded-xl border border-border bg-card p-6 text-foreground">
      <h2 className="text-lg font-semibold">Não foi possível conectar ao Supabase externo</h2>
      <p className="mt-2 text-sm text-muted-foreground">{configurationError}</p>
      <p className="mt-3 text-sm text-muted-foreground">O cliente usa o projeto externo NEXUS por padrão. Se você definiu VITE_NEXUS_SUPABASE_URL ou VITE_NEXUS_SUPABASE_PUBLISHABLE_KEY, confira se os valores estão corretos. Nunca use a chave secreta/service_role no navegador.</p>
    </section>;
  }

  if (!user) {
    return <main className="min-h-screen bg-background px-5 py-12 text-foreground">
      <section className="mx-auto max-w-md rounded-xl border border-border bg-card p-6">
        <div className="mb-2 text-xs font-semibold tracking-widest text-primary">NEXUS · CONTA EXTERNA</div>
        <h1 className="text-2xl font-semibold">{mode === "login" ? "Entrar no NEXUS" : "Criar conta NEXUS"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Esta conta pertence ao Supabase externo do NEXUS e é separada do acesso do Lovable Cloud.</p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="grid gap-1 text-sm">E-mail
            <input className="rounded-md border border-border bg-background px-3 py-2" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)}/>
          </label>
          <label className="grid gap-1 text-sm">Senha
            <input className="rounded-md border border-border bg-background px-3 py-2" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)}/>
          </label>
          <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}</button>
        </form>
        {message && <p role="status" className="mt-4 rounded-md border border-border p-3 text-sm">{message}</p>}
        <button className="mt-4 text-sm text-primary underline" type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setPassword(""); setMessage(""); }}>
          {mode === "login" ? "Ainda não tenho conta — criar cadastro" : "Já tenho conta — entrar"}
        </button>
      </section>
    </main>;
  }

  return <div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-5 py-2 text-xs text-muted-foreground">
      <span>Sessão externa NEXUS ativa · {user.email}</span>
      <button type="button" disabled={busy} onClick={() => void signOut()} className="underline disabled:opacity-50">Sair da conta NEXUS</button>
    </div>
    {children}
    {message && <p role="status" className="mx-auto max-w-5xl px-5 py-2 text-sm text-muted-foreground">{message}</p>}
  </div>;
}
