import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Wipes everything that represents "session progress" so the demo can be
// shown fresh to a new audience — leaves seed data (patients, encounters,
// appointments, briefs, inbox_items, clinics, profiles) untouched.
//
// Deliberately does NOT clear triage_results/form_results/referral_results:
// those are deterministic AI-output caches keyed to inbox item content, not
// session progress, and without a configured ANTHROPIC_API_KEY there's no
// way to regenerate them — wiping them here would brick the demo instead
// of resetting it.
export async function POST() {
  const db = createSupabaseServiceClient();

  const tables = ["triage_actions", "tasks"];
  for (const table of tables) {
    const { error } = await db.from(table).delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) return NextResponse.json({ error: `Failed to clear ${table}: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
