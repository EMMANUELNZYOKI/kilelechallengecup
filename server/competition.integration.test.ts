import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, beforeAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const competitionMigration = readFileSync(
  resolve(import.meta.dirname, "../supabase/migrations/20261128003000_configurable_competitions_and_scheduling.sql"),
  "utf8",
);
const rosterMigration = readFileSync(
  resolve(import.meta.dirname, "../supabase/migrations/20261128010000_player_roster_eligibility.sql"),
  "utf8",
);

describe("competition migration contract", () => {
  it("defines independent competition configuration and lifecycle controls", () => {
    for (const fragment of [
      "competition_status",
      "team_capacity",
      "registration_opens_at",
      "registration_closes_at",
      "points_for_win",
      "group_count",
      "tie_breakers",
      "CREATE OR REPLACE FUNCTION public.create_competition",
      "CREATE OR REPLACE FUNCTION public.set_competition_publication",
      "CREATE POLICY tournament_categories_admin_read",
    ]) expect(competitionMigration).toContain(fragment);
  });

  it("defines scoped registration, preview, conflict detection, and transactional generation", () => {
    for (const fragment of [
      "CREATE OR REPLACE FUNCTION public.register_team_for_competition",
      "team_already_registered",
      "competition_capacity_reached",
      "registration_closed",
      "CREATE OR REPLACE FUNCTION public.check_fixture_schedule_conflict",
      "CREATE OR REPLACE FUNCTION public.preview_round_robin_conflicts",
      "duplicate_team_pairing",
      "CREATE OR REPLACE FUNCTION public.generate_round_robin_fixtures",
      "home_team_id",
      "away_team_id",
      "venue has an overlapping fixture",
    ]) expect(competitionMigration).toContain(fragment);
  });

  it("defines roster records and player-level age validation without inserting player data", () => {
    for (const fragment of [
      "CREATE TABLE IF NOT EXISTS public.players",
      "date_of_birth date NOT NULL",
      "verification_status",
      "CREATE OR REPLACE FUNCTION public.validate_player_competition_eligibility",
      "player_age_outside_competition_range",
      "CREATE OR REPLACE FUNCTION public.approve_team_competition_registration",
      "roster_required",
      "All verified roster players passed",
    ]) expect(rosterMigration).toContain(fragment);
    expect(rosterMigration).not.toMatch(/INSERT INTO public\.players/i);
  });
});

const integrationEnabled = process.env.SUPABASE_INTEGRATION === "1";
const configuredUrl = process.env.SUPABASE_URL ?? "";
const configuredKey = process.env.SUPABASE_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";
const expectedProjectRef = process.env.SUPABASE_PROJECT_REF ?? "";
const projectRefMatches = expectedProjectRef.length > 0 && configuredUrl.includes(`${expectedProjectRef}.supabase.co`);
const liveSuite = integrationEnabled && Boolean(configuredUrl && configuredKey && projectRefMatches);
const testAccessToken = process.env.SUPABASE_TEST_ACCESS_TOKEN ?? "";
const authenticatedLiveSuite = liveSuite && Boolean(testAccessToken);

function expectUnauthenticatedOr(error: { code?: string; message?: string } | null, message: string) {
  expect(error).not.toBeNull();
  if (authenticatedLiveSuite) expect(error?.message).toContain(message);
  else expect(error?.code).toBe("42501");
}

describe.skipIf(!liveSuite)("Supabase competition and scheduling integration", () => {
  let client: SupabaseClient;

  beforeAll(() => {
    client = createClient(configuredUrl, configuredKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: testAccessToken ? { headers: { Authorization: `Bearer ${testAccessToken}` } } : undefined,
    });
  });

  it("exposes the conflict checker without requiring fabricated fixtures", async () => {
    const { data, error } = await client.rpc("check_fixture_schedule_conflict", {
      requested_category_id: null,
      requested_home_team_id: null,
      requested_away_team_id: null,
      requested_kickoff_at: null,
      requested_venue: null,
      requested_duration_minutes: 90,
    });
    if (authenticatedLiveSuite) {
      expect(error).toBeNull();
      expect(data).toBeNull();
    } else {
      expect(error?.code).toBe("42501");
    }
  });

  it("rejects registration for a nonexistent competition", async () => {
    const { error } = await client.rpc("register_team_for_competition", {
      requested_team_id: "00000000-0000-0000-0000-000000000000",
      requested_category_id: "00000000-0000-0000-0000-000000000000",
    });
    expectUnauthenticatedOr(error, "competition_not_found");
  });

  it("rejects generation and preview for a nonexistent competition", async () => {
    const args = {
      requested_category_id: "00000000-0000-0000-0000-000000000000",
      requested_start_at: new Date().toISOString(),
      requested_interval_minutes: 120,
      requested_duration_minutes: 90,
      requested_venue: null,
    };
    const [preview, generation] = await Promise.all([
      client.rpc("preview_round_robin_conflicts", args),
      client.rpc("generate_round_robin_fixtures", args),
    ]);
    expectUnauthenticatedOr(preview.error, "competition_not_found");
    expectUnauthenticatedOr(generation.error, "competition_not_found");
  });

  it("rejects publication and player approval for nonexistent records", async () => {
    const [publication, approval, eligibility] = await Promise.all([
      client.rpc("set_competition_publication", { requested_category_id: "00000000-0000-0000-0000-000000000000", requested_action: "publish" }),
      client.rpc("approve_team_competition_registration", { requested_entry_id: "00000000-0000-0000-0000-000000000000" }),
      client.rpc("validate_player_competition_eligibility", { requested_player_id: "00000000-0000-0000-0000-000000000000", requested_category_id: "00000000-0000-0000-0000-000000000000" }),
    ]);
    expectUnauthenticatedOr(publication.error, "not_authorized");
    expectUnauthenticatedOr(approval.error, "registration_not_found");
    if (authenticatedLiveSuite) {
      expect(eligibility.error).toBeNull();
      expect(eligibility.data?.[0]?.reason).toBe("player_not_found");
    } else {
      expect(eligibility.error?.code).toBe("42501");
    }
  });
});
