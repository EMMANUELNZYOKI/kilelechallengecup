import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// @ts-ignore Deno resolves the URL import when deploying this Edge Function.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
};

function originAllowed(origin: string | null) {
  const configuredOrigin = Deno.env.get("PORTAL_ORIGIN");
  return !!configuredOrigin && origin === configuredOrigin;
}

function json(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...(originAllowed(origin) ? { "Access-Control-Allow-Origin": origin! } : {}),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, ...(originAllowed(origin) ? { "Access-Control-Allow-Origin": origin! } : {}) },
    });
  }
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);

  const authorization = request.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "authentication_required" }, origin);
  if (!Deno.env.get("PORTAL_ORIGIN")) return json(503, { error: "portal_origin_not_configured" }, origin);
  if (!originAllowed(origin)) return json(403, { error: "origin_not_allowed" }, origin);

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return json(400, { error: "invalid_request" }, origin);
  }
  const userId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return json(400, { error: "valid_official_user_required" }, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(503, { error: "server_configuration_incomplete" }, origin);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: actor, error: actorError } = await adminClient.auth.getUser(token);
  if (actorError || !actor.user) return json(401, { error: "invalid_session" }, origin);

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { error: deleteProfileError } = await callerClient.rpc("delete_match_official_profile", {
    requested_user_id: userId,
  });
  if (deleteProfileError) {
    const status = /not_authorized|42501/i.test(deleteProfileError.message) ? 403 : /not_found|P0002/i.test(deleteProfileError.message) ? 404 : 500;
    return json(status, { error: "official_profile_delete_failed", message: deleteProfileError.message }, origin);
  }

  const { error: deleteAuthError } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteAuthError) {
    return json(500, {
      error: "official_auth_delete_failed",
      message: "The portal profile and role were removed, but the Supabase Auth account could not be deleted. Access is already blocked; retry the deletion from the roster.",
    }, origin);
  }

  return json(200, { message: "Match Official deleted and portal access removed." }, origin);
});
