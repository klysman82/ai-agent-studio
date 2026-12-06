import { createFileRoute } from "@tanstack/react-router";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NEXUS Market AI" },
      { name: "description", content: "NEXUS Market AI — futuro agente de inteligência e análise de mercados financeiros." },
      { property: "og:title", content: "NEXUS Market AI" },
      { property: "og:description", content: "Agente de inteligência e análise de mercados financeiros." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});

function Index() {
  useWebMCP({
    name: "read_current_page",
    description: "Verifica a página inicial vazia do projeto NEXUS Market AI, sem alterar seu conteúdo.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: () => runWebMCPTool("read_current_page", () => "NEXUS Market AI. Área de trabalho inicial vazia, preparada para desenvolvimento."),
  });

  return <main className="min-h-screen bg-background" aria-label="Área de trabalho do NEXUS Market AI" />;
}
