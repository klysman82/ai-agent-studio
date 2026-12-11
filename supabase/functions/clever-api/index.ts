import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve((request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  return Response.json(
    {
      error: "IA externa desativada. O NEXUS não chama serviços de IA pagos sem autorização explícita.",
      code: "EXTERNAL_AI_DISABLED",
    },
    { status: 410, headers },
  );
});
