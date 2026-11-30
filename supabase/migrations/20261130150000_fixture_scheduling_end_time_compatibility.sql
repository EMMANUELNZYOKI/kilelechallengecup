-- Restore the scheduling end-time column required by fixture conflict checks,
-- official appointment validation, and generated round-robin fixtures.
-- Additive and safe for existing records; no fixture data is fabricated.

ALTER TABLE public.fixtures
  ADD COLUMN IF NOT EXISTS scheduled_end_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'fixtures_scheduled_end_after_kickoff_check'
      AND conrelid = 'public.fixtures'::regclass
  ) THEN
    ALTER TABLE public.fixtures
      ADD CONSTRAINT fixtures_scheduled_end_after_kickoff_check
      CHECK (scheduled_end_at IS NULL OR (kickoff_at IS NOT NULL AND scheduled_end_at > kickoff_at));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS fixtures_scheduled_end_idx
  ON public.fixtures (scheduled_end_at);
