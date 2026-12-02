import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// @ts-ignore Deno resolves the URL import when deploying this Edge Function.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Response | Promise<Response>): void };

const corsHeaders = { "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store", Vary: "Origin" };
function allowedOrigins() { return (Deno.env.get("PORTAL_ORIGIN") ?? "").split(",").map(value => value.trim()).filter(Boolean); }
function originIsAllowed(origin: string | null) { const configured = allowedOrigins(); return !origin || configured.length === 0 || configured.includes(origin); }
function json(status: number, body: Record<string, unknown>, origin: string | null) { const headers = new Headers({ ...corsHeaders, "Content-Type": "application/json" }); if (origin && originIsAllowed(origin)) headers.set("Access-Control-Allow-Origin", origin); return new Response(JSON.stringify(body), { status, headers }); }

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") { const headers = new Headers(corsHeaders); if (origin && originIsAllowed(origin)) headers.set("Access-Control-Allow-Origin", origin); return new Response(null, { status: 204, headers }); }
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!originIsAllowed(origin)) return json(403, { error: "origin_not_allowed", message: "The portal origin is not allowed by the Edge Function configuration." }, origin);
  const authorization = request.headers.get("Authorization"); const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL"); const anonKey = Deno.env.get("SUPABASE_ANON_KEY"); const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token) return json(401, { error: "authentication_required", message: "Sign in as a Super Administrator before provisioning an official." }, origin);
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(503, { error: "server_configuration_incomplete", message: "The provisioning function is missing its Supabase server configuration." }, origin);
  let payload: { email?: unknown; temporary_password?: unknown };
  try { payload = await request.json(); } catch { return json(400, { error: "invalid_request", message: "Send a JSON body with email and temporary_password." }, origin); }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : ""; const temporaryPassword = typeof payload.temporary_password === "string" ? payload.temporary_password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || temporaryPassword.length < 12) return json(400, { error: "valid_email_and_password_required", message: "Provide a valid email and a temporary password of at least 12 characters." }, origin);
  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: actor, error: actorError } = await adminClient.auth.getUser(token); if (actorError || !actor.user) return json(401, { error: "invalid_session", message: "Your session is no longer valid. Sign in again." }, origin);
  const callerClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: isSuperAdmin, error: roleError } = await callerClient.rpc("has_tournament_role", { requested_role: "super_admin", requested_edition_id: null, requested_academy_id: null, requested_team_id: null });
  if (roleError) return json(500, { error: "authorization_lookup_failed", message: roleError.message }, origin);
  if (isSuperAdmin !== true) return json(403, { error: "not_authorized", message: "Only a Super Administrator can create Match Official accounts." }, origin);
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({ email, password: temporaryPassword, email_confirm: true, user_metadata: { display_name: email.split("@")[0] } });
  if (createError || !created.user) { const duplicate = /already|exists|registered/i.test(createError?.message ?? ""); return json(400, { error: duplicate ? "official_email_already_exists" : "official_account_could_not_be_created", message: duplicate ? "An Auth account already exists for this email." : createError?.message ?? "Supabase could not create the Auth account." }, origin); }
  const { error: profileError } = await callerClient.rpc("register_match_official", { requested_user_id: created.user.id, requested_email: email, requested_full_name: email.split("@")[0], requested_phone: null, requested_official_role: "centre_referee", requested_license_number: null });
  if (profileError) { await adminClient.auth.admin.deleteUser(created.user.id); const missingRpc = /register_match_official|function .* does not exist/i.test(profileError.message); return json(500, { error: missingRpc ? "official_registration_rpc_missing" : "official_profile_could_not_be_created", message: missingRpc ? "The database registration function is not deployed yet. Apply the official provisioning migration and retry." : profileError.message }, origin); }
  return json(200, { official_user_id: created.user.id, assignment_count: 0, message: "Match Official account created. The active official can report any published played fixture; share the temporary password securely." }, origin);
});
