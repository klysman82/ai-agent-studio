import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ next: oauthReturnPath(s["next"]) }),
  head: () =>
    pageMeta(
      "Acesso privado · NEXUS Market AI",
      "Acesso exclusivo à área privada do proprietário do NEXUS Market AI.",
    ),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyExistingSession() {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (!active || sessionError || !session) return;

      const { data: isOwner, error: ownerError } = await supabase.rpc("nexus_is_owner");
      if (!active) return;

      if (ownerError || isOwner !== true) {
        await supabase.auth.signOut();
        if (active) setError("Esta conta não está autorizada a acessar o NEXUS.");
        return;
      }

      window.location.assign(next);
    }

    void verifyExistingSession();
    return () => {
      active = false;
    };
  }, [next]);

  async function signIn() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");

    try {
      const callback = new URL("/login", window.location.origin);
      callback.searchParams.set("next", next);
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: callback.href,
      });

      if (result.error) throw result.error;

      if (!result.redirected) {
        const { data: isOwner, error: ownerError } = await supabase.rpc("nexus_is_owner");
        if (ownerError || isOwner !== true) {
          await supabase.auth.signOut();
          setError("Esta conta não está autorizada. Somente a conta proprietária pode entrar.");
          return;
        }
        window.location.assign(next);
      }
    } catch {
      setError(
        "Não foi possível autorizar a entrada. Verifique se está usando a conta Google proprietária.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <section className="w-full max-w-sm space-y-6">
        <div>
          <h1 className="font-display text-2xl font-medium">NEXUS Market AI</h1>
          <p className="mt-3 text-muted-foreground">
            Ambiente privado. O acesso é exclusivo da conta proprietária autorizada.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Button
            variant="outline"
            className="google-sign-in h-10 w-full gap-2.5 px-3 text-sm font-medium"
            disabled={busy}
            onClick={() => void signIn()}
          >
            <svg
              aria-hidden="true"
              className="size-[18px]"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
            >
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Entrar com Google
          </Button>
        </div>
        {busy && (
          <p role="status" className="text-sm text-muted-foreground">
            Verificando autorização…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
