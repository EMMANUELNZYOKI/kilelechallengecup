import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader) return json({ error: "missing_authorization" }, 401);
    const body = await request.json() as { academy_id?: string; storage_path?: string; passport_photo_path?: string; field_name?: string; jersey_number?: number };
    if (!body.academy_id || !body.storage_path || !body.passport_photo_path || !body.field_name || body.jersey_number == null) return json({ error: "player_identity_fields_required" }, 400);
    if (body.field_name.trim().length < 2 || body.field_name.trim().length > 120 || !Number.isInteger(body.jersey_number) || body.jersey_number < 0 || body.jersey_number > 99) return json({ error: "invalid_player_identity_fields" }, 400);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
    const serviceClient = createClient(url, serviceKey);
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) return json({ error: "invalid_session" }, 401);

    const { data: authorized, error: authorizationError } = await userClient.rpc("can_manage_academy", { requested_academy_id: body.academy_id });
    if (authorizationError || authorized !== true) return json({ error: "not_authorized_for_team" }, 403);

    const { data: file, error: downloadError } = await serviceClient.storage.from("player-verification-documents").download(body.storage_path);
    if (downloadError || !file) return json({ error: "birth_certificate_not_found" }, 400);
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) return json({ error: "document_extraction_not_configured" }, 503);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = file.type || "application/octet-stream";
    const base64 = btoa(String.fromCharCode(...bytes));
    const completion = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-4o-mini", temperature: 0, response_format: { type: "json_object" }, messages: [{ role: "system", content: "Extract only the printed identity fields from this birth certificate. Return JSON with given_name, family_name, date_of_birth (YYYY-MM-DD), confidence (0..1), and authenticity_status. Do not invent missing values. authenticity_status must be candidate_original, suspected_duplicate, or unreadable. This is a candidate assessment, never a final authenticity decision." }, { role: "user", content: [{ type: "text", text: "Read this birth certificate." }, { type: "image_url", image_url: { url: `data:${mime};base64,${base64}` } }] }] })
    });
    if (!completion.ok) return json({ error: "document_extraction_failed" }, 422);
    const completionJson = await completion.json();
    const extracted = JSON.parse(completionJson.choices?.[0]?.message?.content ?? "{}");
    if (!extracted.given_name || !extracted.family_name || !/^\d{4}-\d{2}-\d{2}$/.test(extracted.date_of_birth)) return json({ error: "document_identity_unreadable" }, 422);

    const { data: academyTeams } = await serviceClient.from("teams").select("id").eq("academy_id", body.academy_id).eq("is_active", true).limit(100);
    const teamIds = (academyTeams ?? []).map((team) => team.id);
    const { data: entries } = teamIds.length ? await serviceClient.from("team_category_entries").select("team_id,category_id,edition_id").in("team_id", teamIds).eq("status", "approved").limit(200) : { data: [] };
    const categoryIds = (entries ?? []).map((entry) => entry.category_id);
    const { data: categories } = categoryIds.length ? await serviceClient.from("tournament_categories").select("id,edition_id,min_age_years,max_age_years,eligibility_cutoff").in("id", categoryIds).limit(200) : { data: [] };
    const birthDate = new Date(extracted.date_of_birth);
    const eligible = [];
    for (const category of categories ?? []) {
      const entry = (entries ?? []).find((item) => item.category_id === category.id);
      const { data: edition } = await serviceClient.from("tournament_editions").select("start_date").eq("id", category.edition_id).limit(1).maybeSingle();
      const cutoff = category.eligibility_cutoff ?? edition?.start_date;
      const date = cutoff ? new Date(cutoff) : null;
      const age = date ? date.getUTCFullYear() - birthDate.getUTCFullYear() - (date.getUTCMonth() < birthDate.getUTCMonth() || (date.getUTCMonth() === birthDate.getUTCMonth() && date.getUTCDate() < birthDate.getUTCDate()) ? 1 : 0) : null;
      if (entry && age !== null && category.min_age_years !== null && category.max_age_years !== null && age >= category.min_age_years && age <= category.max_age_years) eligible.push({ category, entry, age, width: category.max_age_years - category.min_age_years });
    }
    eligible.sort((a, b) => a.width - b.width);
    const selected = eligible[0];
    if (!selected) return json({ error: "no_eligible_published_category" }, 422);
    const { data: player, error: playerError } = await serviceClient.from("players").insert({ team_id: selected.entry.team_id, given_name: extracted.given_name, family_name: extracted.family_name, field_name: body.field_name.trim(), jersey_number: body.jersey_number, passport_photo_path: body.passport_photo_path, date_of_birth: extracted.date_of_birth }).select("id").single();
    if (playerError || !player) return json({ error: "player_creation_failed" }, 500);
    const { data: document, error: documentError } = await serviceClient.from("player_documents").insert({ player_id: player.id, document_type: "birth_certificate", storage_path: body.storage_path, extraction_status: "candidate_ready", extracted_given_name: extracted.given_name, extracted_family_name: extracted.family_name, extracted_date_of_birth: extracted.date_of_birth, extraction_confidence: Number(extracted.confidence ?? 0), authenticity_status: extracted.authenticity_status ?? "unverified" }).select("id").single();
    if (documentError || !document) { await serviceClient.from("players").delete().eq("id", player.id); return json({ error: "document_registration_failed" }, 500); }

    await serviceClient.from("player_category_registrations").upsert({ player_id: player.id, category_id: selected.category.id, edition_id: selected.category.edition_id, status: "pending", calculated_age: selected.age, eligibility_reason: "Automatically matched from the birth certificate; awaiting Super Admin verification." }, { onConflict: "player_id,category_id" });
    await serviceClient.from("audit_events").insert({ actor_user_id: user.id, action: "player_birth_certificate_submitted", resource_table: "players", resource_id: player.id, metadata: { document_id: document.id, authenticity_status: extracted.authenticity_status, extraction_confidence: extracted.confidence } });
    return json({ player_id: player.id, document_id: document.id });
  } catch (error) {
    console.error(error);
    return json({ error: "player_document_registration_failed" }, 500);
  }
});
