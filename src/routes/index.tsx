import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Novo Agente de IA" },
      { name: "description", content: "Página em branco pronta para a criação do seu futuro agente de IA." },
      { property: "og:title", content: "Novo Agente de IA" },
      { property: "og:description", content: "Página em branco pronta para a criação do seu futuro agente de IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          Novo Agente de IA
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Página em branco pronta para começar a construir seu agente.
        </p>
      </div>
    </main>
  );
}
