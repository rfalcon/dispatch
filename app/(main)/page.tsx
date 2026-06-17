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

  const urgencyOrder: Record<string, number> = { urgent: 0, soon: 1, routine: 2 };
  const sorted = [...items].sort((a, b) => {
    const ua = urgencyOrder[a.ground_truth?.urgency ?? "routine"] ?? 2;
    const ub = urgencyOrder[b.ground_truth?.urgency ?? "routine"] ?? 2;
    if (ua !== ub) return ua - ub;
    return new Date(b.received).getTime() - new Date(a.received).getTime();
  });

  return <InboxClientShell items={sorted} />;
}
