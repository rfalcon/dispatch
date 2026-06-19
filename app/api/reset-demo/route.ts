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

  // Visit completion (set via /api/visits) lives on briefs.accepted_actions
  // rather than a dedicated column — see that route for why. Reset it the
  // same way: clear the flag on seeded briefs, and drop the placeholder
  // rows /api/visits creates for appointments that had no seeded brief.
  const { data: briefs, error: briefsErr } = await db.from("briefs").select("id, brief_json, accepted_actions");
  if (briefsErr) return NextResponse.json({ error: `Failed to read briefs: ${briefsErr.message}` }, { status: 500 });

  for (const b of briefs ?? []) {
    if (!b.accepted_actions || Object.keys(b.accepted_actions).length === 0) continue;

    const topics = (b.brief_json as { topics?: unknown[] } | null)?.topics ?? [];
    if (topics.length === 0) {
      // Placeholder brief synthesized by /api/visits — nothing to keep.
      await db.from("briefs").delete().eq("id", b.id);
    } else {
      await db.from("briefs").update({ accepted_actions: {} }).eq("id", b.id);
    }
  }

  return NextResponse.json({ ok: true });
}
