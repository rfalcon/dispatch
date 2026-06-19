import { createSupabaseServiceClient } from "@/lib/supabase/service";
import InboxClientShell from "@/components/InboxClientShell";
import type { InboxItem } from "@/types";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const db = createSupabaseServiceClient();
  const { data, error } = await db
    .from("inbox_items")
    .select("*")
    .order("received", { ascending: false });

  if (error) {
    return (
      <div style={{ color: "var(--critical-text)", fontSize: 13, padding: "32px 0" }}>
        Failed to load inbox: {error.message}
      </div>
    );
  }

  const items = (data ?? []) as InboxItem[];

  // Latest decision per item — drives which items have left the active
  // queue (actioned/escalated) vs. are just deprioritized (snoozed).
  const { data: actions } = await db
    .from("triage_actions")
    .select("item_id, decision, acted_at")
    .order("acted_at", { ascending: true });

  const decisions: Record<string, "actioned" | "escalated" | "snoozed"> = {};
  for (const a of actions ?? []) {
    decisions[a.item_id] = a.decision as "actioned" | "escalated" | "snoozed";
  }

  const urgencyOrder: Record<string, number> = { urgent: 0, soon: 1, routine: 2 };
  const sorted = [...items].sort((a, b) => {
    // result_status "critical" must outrank everything else regardless of
    // urgency — a critical lab value can't be tied (and date-bumped below)
    // by a same-day urgent message that isn't life-threatening.
    const ca = a.ground_truth?.result_status === "critical" ? 0 : 1;
    const cb = b.ground_truth?.result_status === "critical" ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const ua = urgencyOrder[a.ground_truth?.urgency ?? "routine"] ?? 2;
    const ub = urgencyOrder[b.ground_truth?.urgency ?? "routine"] ?? 2;
    if (ua !== ub) return ua - ub;
    return new Date(b.received).getTime() - new Date(a.received).getTime();
  });

  return <InboxClientShell items={sorted} decisions={decisions} />;
}
