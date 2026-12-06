import { defineTool } from "@lovable.dev/mcp-js";

export default defineTool({
  name: "get_app_status",
  title: "Consultar estado do aplicativo",
  description: "Consulta o estado atual do aplicativo, que contém uma página em branco para um futuro agente de IA.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => ({ content: [{ type: "text", text: "Novo Agente de IA: página em branco pronta para começar a construir seu agente. Nenhum agente foi implementado ainda." }] }),
});