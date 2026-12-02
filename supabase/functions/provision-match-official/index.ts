import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// @ts-ignore Deno resolves the URL import when deploying this Edge Function.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });
  const authorization = request.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token) return json(401, { error: "authentication_required" });
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(503, { error: "server_configuration_incomplete" });

  let payload: { email?: unknown; temporary_password?: unknown };
  try { payload = await request.json(); } catch { return json(400, { error: "invalid_request" }); }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const temporaryPassword = typeof payload.temporary_password === "string" ? payload.temporary_password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || temporaryPassword.length < 12) {
    return json(400, { error: "valid_email_and_password_required" });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: actor, error: actorError } = await adminClient.auth.getUser(token);
  if (actorError || !actor.user) return json(401, { error: "invalid_session" });

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: isSuperAdmin, error: roleError } = await callerClient.rpc("has_tournament_role", {
    requested_role: "super_admin",
    requested_edition_id: null,
    requested_academy_id: null,
    requested_team_id: null,
  });
  if (roleError || isSuperAdmin !== true) return json(403, { error: "not_authorized" });

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({ email, password: temporaryPassword, email_confirm: true, user_metadata: { display_name: email.split("@")[0] } });
  if (createError || !created.user) return json(400, { error: "official_account_could_not_be_created" });

  const { error: profileError } = await callerClient.rpc("register_match_official", {
    requested_user_id: created.user.id,
    requested_email: email,
    requested_full_name: email.split("@")[0],
    requested_phone: null,
    requested_official_role: "centre_referee",
    requested_license_number: null,
  });
  if (profileError) {
    await adminClient.auth.admin.deleteUser(created.user.id);
    return json(500, { error: "official_profile_could_not_be_created" });
  }
  return json(200, { official_user_id: created.user.id, assignment_count: 0, message: "Match Official account created. The active official can report any published played fixture; share the temporary password securely." });
});
