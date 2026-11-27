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
const allowedRoles = new Set([
  "centre_referee", "assistant_referee_1", "assistant_referee_2",
  "fourth_official", "match_commissioner",
]);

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
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const fullName = typeof payload.full_name === "string" ? payload.full_name.trim() : "";
  const phone = typeof payload.phone === "string" ? payload.phone.trim() : "";
  const license = typeof payload.license_number === "string" ? payload.license_number.trim() : "";
  const officialRole = typeof payload.official_role === "string" ? payload.official_role : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
      || fullName.length < 2 || fullName.length > 120
      || (phone && (phone.length < 7 || phone.length > 40))
      || license.length > 120 || !allowedRoles.has(officialRole)) {
    return json(400, { error: "valid_official_details_required" }, origin);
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

  const actorId = userResult.user.id;
  const { data: adminRows, error: roleError } = await adminClient.from("user_role_assignments")
    .select("id").eq("user_id", actorId).eq("role", "super_admin").limit(1);
  if (roleError) return json(500, { error: "authorization_check_failed" }, origin);
  if (!adminRows?.length) return json(403, { error: "super_administrator_required" }, origin);

  const redirectTo = `${origin}/portal?portal=official&set-password=1`;
  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { display_name: fullName, phone: phone || null },
  });
  if (inviteError || !inviteData.user) {
    // Do not disclose whether the email address already has an account.
    return json(400, { error: "invitation_could_not_be_created" }, origin);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { error: profileError } = await callerClient.rpc("register_match_official", {
    requested_user_id: inviteData.user.id,
    requested_email: email,
    requested_full_name: fullName,
    requested_phone: phone || null,
    requested_official_role: officialRole,
    requested_license_number: license || null,
  });
  if (profileError) {
    await adminClient.auth.admin.deleteUser(inviteData.user.id);
    return json(500, { error: "official_profile_creation_failed" }, origin);
  }

  return json(200, {
    message: "Invitation sent. The official will set their own password; appointments can be assigned after the invitation is accepted.",
  }, origin);
});
