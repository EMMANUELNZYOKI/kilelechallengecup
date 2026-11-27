import { createClient } from "@supabase/supabase-js";

// This publishable key is designed for browser use. Authorization is enforced by Postgres RLS.
// Never place a Supabase secret/service-role key in this module or any Vite-exposed variable.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL ?? "https://xahxjdoptgaizcyltfig.supabase.co",
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_tOpi53MM0YwD1B4jNLZg4w_y3--RBDA",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
