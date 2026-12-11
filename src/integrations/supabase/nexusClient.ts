import { createClient } from "@supabase/supabase-js";

type NexusClient = ReturnType<typeof createClient>;
let client: NexusClient | undefined;

function createNexusClient(): NexusClient {
  const url = import.meta.env["VITE_NEXUS_SUPABASE_URL"] ||
    (typeof process !== "undefined" ? process.env["NEXUS_SUPABASE_URL"] : undefined) ||
    "https://dmgeckkhmrmcnuuovunv.supabase.co";
  const publishableKey = import.meta.env["VITE_NEXUS_SUPABASE_PUBLISHABLE_KEY"] ||
    (typeof process !== "undefined" ? process.env["NEXUS_SUPABASE_PUBLISHABLE_KEY"] : undefined) ||
    "sb_publishable_pBKKygcCgs773wkWBpD_tw_oBAY1FlB";

  // The fallback key is a public publishable key, never a secret/service-role key.
  return createClient(url, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

/**
 * Dedicated client for the external NEXUS Supabase project.
 * It intentionally never falls back to the Lovable Cloud Supabase client.
 */
export const nexusSupabase = new Proxy({} as NexusClient, {
  get(_target, property) {
    if (!client) client = createNexusClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
