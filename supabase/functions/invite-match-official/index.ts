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

function originAllowed(origin: string | null) {
  const configuredOrigin = Deno.env.get("PORTAL_ORIGIN");
  return !!configuredOrigin && origin === configuredOrigin;
}

function json(status: number, body: Record<string, unknown>, origin: string | null) {
  const allowed = originAllowed(origin);
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...(allowed ? { "Access-Control-Allow-Origin": origin! } : {}),
      "Content-Type": "application/json",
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
  if (!originAllowed(origin)) {
    return json(403, { error: "origin_not_allowed" }, origin);
  }

  let payload: { email?: unknown; fixture_id?: unknown };
  try {
    payload = await request.json();
  } catch {
    return json(400, { error: "invalid_request" }, origin);
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const fixtureId = typeof payload.fixture_id === "string" ? payload.fixture_id : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fixtureId)) {
    return json(400, { error: "valid_email_and_fixture_required" }, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(503, { error: "server_configuration_incomplete" }, origin);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userResult, error: userError } = await adminClient.auth.getUser(token);
  if (userError || !userResult.user) return json(401, { error: "invalid_session" }, origin);

  const { data: fixture, error: fixtureError } = await adminClient
    .from("fixtures")
    .select("id,edition_id")
    .eq("id", fixtureId)
    .maybeSingle();
  if (fixtureError || !fixture) return json(404, { error: "fixture_not_found" }, origin);

  const actorId = userResult.user.id;
  const [{ data: globalAdmin, error: globalError }, { data: editionAdmin, error: editionError }] = await Promise.all([
    adminClient.from("user_role_assignments").select("id").eq("user_id", actorId).eq("role", "super_admin").limit(1),
    adminClient.from("user_role_assignments").select("id").eq("user_id", actorId).eq("role", "tournament_admin").eq("edition_id", fixture.edition_id).limit(1),
  ]);
  if (globalError || editionError) return json(500, { error: "authorization_check_failed" }, origin);
  if (!(globalAdmin?.length || editionAdmin?.length)) return json(403, { error: "not_authorized_for_fixture" }, origin);

  const redirectTo = `${origin}/portal?portal=official`;
  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (inviteError || !inviteData.user) {
    // Do not disclose whether an email address already has an account.
    return json(400, { error: "invitation_could_not_be_created" }, origin);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: assignmentId, error: assignmentError } = await callerClient.rpc("assign_match_official", {
    requested_fixture_id: fixtureId,
    requested_official_user_id: inviteData.user.id,
  });
  if (assignmentError || !assignmentId) {
    // Revoke the just-created, still-unconfirmed invitation if the scoped DB assignment fails.
    await adminClient.auth.admin.deleteUser(inviteData.user.id);
    return json(500, { error: "invitation_assignment_failed" }, origin);
  }

  return json(200, { message: "Invitation sent; this Match Official is assigned only to the selected match.", assignment_id: assignmentId }, origin);
});
