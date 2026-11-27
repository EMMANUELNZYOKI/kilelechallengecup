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
  "Vary": "Origin",
};

function json(status: number, body: Record<string, unknown>, origin: string | null) {
  const configuredOrigin = Deno.env.get("PORTAL_ORIGIN");
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...(configuredOrigin && origin === configuredOrigin ? { "Access-Control-Allow-Origin": origin } : {}),
      "Content-Type": "application/json",
    },
  });
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  const authorization = request.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token) return json(401, { error: "authentication_required" }, origin);
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(503, { error: "server_configuration_incomplete" }, origin);
  const configuredOrigin = Deno.env.get("PORTAL_ORIGIN");
  if (!configuredOrigin || origin !== configuredOrigin) return json(403, { error: "origin_not_allowed" }, origin);

  let payload: { email?: unknown; temporary_password?: unknown; fixture_ids?: unknown };
  try { payload = await request.json(); } catch { return json(400, { error: "invalid_request" }, origin); }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const temporaryPassword = typeof payload.temporary_password === "string" ? payload.temporary_password : "";
  const fixtureIds = Array.isArray(payload.fixture_ids) ? [...new Set(payload.fixture_ids.filter((value): value is string => typeof value === "string" && uuidPattern.test(value)))] : [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || temporaryPassword.length < 12 || fixtureIds.length < 1) {
    return json(400, { error: "valid_email_password_and_fixture_required" }, origin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: actor, error: actorError } = await adminClient.auth.getUser(token);
  if (actorError || !actor.user) return json(401, { error: "invalid_session" }, origin);
  const { data: adminRows, error: adminError } = await adminClient.from("user_role_assignments").select("id").eq("user_id", actor.user.id).eq("role", "super_admin").limit(1);
  if (adminError || !adminRows?.length) return json(403, { error: "not_authorized" }, origin);

  const { data: fixtures, error: fixtureError } = await adminClient.from("fixtures").select("id").in("id", fixtureIds).limit(100);
  if (fixtureError || (fixtures?.length ?? 0) !== fixtureIds.length) return json(404, { error: "one_or_more_fixtures_not_found" }, origin);
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({ email, password: temporaryPassword, email_confirm: true, user_metadata: { display_name: email.split("@")[0] } });
  if (createError || !created.user) return json(400, { error: "official_account_could_not_be_created" }, origin);

  const callerClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  for (const fixtureId of fixtureIds) {
    const { error: assignmentError } = await callerClient.rpc("assign_match_official", { requested_fixture_id: fixtureId, requested_official_user_id: created.user.id });
    if (assignmentError) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json(500, { error: "official_assignment_failed" }, origin);
    }
  }
  return json(200, { official_user_id: created.user.id, assignment_count: fixtureIds.length, message: "Match Official account created and assigned. Share the temporary password securely; it is not shown again." }, origin);
});
