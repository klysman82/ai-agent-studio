import { createFileRoute } from "@tanstack/react-router";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";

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
  useWebMCP({
    name: "read_current_page",
    description: "Lê o conteúdo da página inicial atualmente aberta, sem alterar a página.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: () => runWebMCPTool("read_current_page", () => "Novo Agente de IA. Página em branco pronta para começar a construir seu agente."),
  });
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          Novo Agente de IA
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Página em branco pronta para começar a construir seu agente.
        </p>
        <img
          src="https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85"
          alt="Cachorro olhando para a câmera"
          className="mx-auto mt-8 h-64 w-64 rounded-2xl object-cover shadow-2xl"
        />
      </div>
    </main>
  );
}
