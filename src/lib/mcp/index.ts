import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getAppStatus from "./tools/get-app-status";

const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "agent-dream-foundry",
  title: "Agent Dream Foundry",
  version: "0.1.0",
  instructions: "Consulte o estado atual do aplicativo com get_app_status. O aplicativo ainda não possui um agente de IA nem registros de agentes.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
    requireOAuthClientClaim: true,
  }),
  tools: [getAppStatus],
});