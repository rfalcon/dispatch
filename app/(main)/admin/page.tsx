import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { openThreadCount } from "@/components/BriefTopics";
import type { Brief, GroundTruth, TaskAssignee, TaskStatus } from "@/types";

export const dynamic = "force-dynamic";

type Urgency = "critical" | "urgent" | "soon" | "routine";
type Decision = "actioned" | "escalated" | "snoozed";

function itemUrgency(gt: GroundTruth | null): Urgency {
  if (gt?.result_status === "critical") return "critical";
  return (gt?.urgency as Urgency) ?? "routine";
}

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase.from("profiles").select("role, clinics(name)").eq("id", user.id).single()
    : { data: null };

  if (!profile || profile.role !== "admin") {
    return (
      <div style={{ padding: "48px 0", color: "var(--text-3)", fontSize: 14 }}>
        You don't have permission to view this page.
      </div>
    );
  }

  const clinicRaw = profile.clinics as { name?: string } | { name?: string }[] | null;
  const clinicName = (Array.isArray(clinicRaw) ? clinicRaw[0]?.name : clinicRaw?.name) ?? "Clinic";

  const db = createSupabaseServiceClient();
  const todayStr = new Date().toISOString().split("T")[0];

  // inbox_items.received and appointments.visit_date are seeded to a single
  // fixed day and never advance, while tasks/triage_actions get real
  // timestamps from live usage. Comparing all four against the real
  // wall-clock date makes the frozen ones permanently read "0 today" once
  // the demo is run past its seed day (same failure as the Visits page) —
  // so the frozen tables use the seeded day closest to today instead, and
  // the live tables keep comparing against the real clock.
  const { data: apptDates } = await db.from("appointments").select("visit_date");
  const distinctApptDates = [...new Set((apptDates ?? []).map((d) => d.visit_date))];
  const seedTodayStr = distinctApptDates.includes(todayStr)
    ? todayStr
    : distinctApptDates.sort((a, b) =>
        Math.abs(new Date(a).getTime() - new Date(todayStr).getTime()) -
        Math.abs(new Date(b).getTime() - new Date(todayStr).getTime()),
      )[0] ?? todayStr;

  const seedStartOfDayMs = new Date(`${seedTodayStr}T00:00:00.000Z`).getTime();
  const isSeedToday = (iso: string) => new Date(iso).getTime() >= seedStartOfDayMs;

  const realStartOfDayMs = new Date(`${todayStr}T00:00:00.000Z`).getTime();
  const isToday = (iso: string) => new Date(iso).getTime() >= realStartOfDayMs;

  const [{ data: inboxItems }, { data: actions }, { data: tasks }, { data: appts }] = await Promise.all([
    db.from("inbox_items").select("ground_truth, received"),
    db.from("triage_actions").select("item_id, decision, acted_at").order("acted_at", { ascending: true }),
    db.from("tasks").select("status, assignee, created_at, source_kind"),
    db.from("appointments").select("id").eq("visit_date", seedTodayStr),
  ]);

  // ── A. Inbox triage volume & urgency mix ──────────────────────────────────
  const allInbox = inboxItems ?? [];
  const todayInbox = allInbox.filter((i) => isSeedToday(i.received));

  function urgencyMix(items: typeof allInbox) {
    const mix: Record<Urgency, number> = { critical: 0, urgent: 0, soon: 0, routine: 0 };
    for (const i of items) mix[itemUrgency(i.ground_truth as GroundTruth | null)]++;
    return mix;
  }

  // Latest decision per item, optionally restricted to a subset of actions
  // (e.g. only today's) — same reduction as app/(main)/page.tsx uses to drive
  // the inbox's resolved/active split.
  function dispositionMix(allActions: typeof actions, totalItems: number) {
    const latest: Record<string, Decision> = {};
    for (const a of allActions ?? []) latest[a.item_id] = a.decision as Decision;
    const counts = { actioned: 0, escalated: 0, snoozed: 0 };
    for (const d of Object.values(latest)) counts[d]++;
    const untouched = Math.max(0, totalItems - (counts.actioned + counts.escalated + counts.snoozed));
    return { ...counts, untouched };
  }

  // triage_actions.acted_at is a live timestamp (set whenever someone
  // actually triages an item), not seed data — but inbox_items doesn't
  // carry an id in this query, so today's disposition can't be scoped to
  // today's specific item set. Since every seeded item shares the same
  // received day, todayInbox is currently equivalent to the full inbox, so
  // using the unfiltered action set here is equivalent to scoping by item
  // and stays correct as long as that single-seed-day assumption holds.
  const inboxToday = { total: todayInbox.length, urgency: urgencyMix(todayInbox), disposition: dispositionMix(actions, todayInbox.length) };
  const inboxAllTime = { total: allInbox.length, urgency: urgencyMix(allInbox), disposition: dispositionMix(actions, allInbox.length) };

  // ── B. Task queue health ──────────────────────────────────────────────────
  const allTasks = tasks ?? [];
  const todayTasks = allTasks.filter((t) => isToday(t.created_at));

  function statusMix(items: typeof allTasks) {
    const mix: Record<TaskStatus, number> = { open: 0, done: 0, snoozed: 0 };
    for (const t of items) mix[t.status as TaskStatus]++;
    return mix;
  }

  const roles: TaskAssignee[] = ["MD", "nurse", "MOA"];
  const byRole = roles.map((role) => ({
    role,
    ...statusMix(allTasks.filter((t) => t.assignee === role)),
  }));

  const visitTasks = allTasks.filter((t) => t.source_kind === "consult");
  const visitTasksOpen = visitTasks.filter((t) => t.status === "open").length;
  const visitTasksDone = visitTasks.filter((t) => t.status === "done").length;

  // ── C. Visit / pre-visit prep coverage (today) ────────────────────────────
  const apptIds = (appts ?? []).map((a) => a.id);
  const { data: briefs } = apptIds.length
    ? await db.from("briefs").select("appointment_id, brief_json, accepted_actions").in("appointment_id", apptIds)
    : { data: [] };

  const totalVisitsToday = apptIds.length;
  const visitsDoneToday = (briefs ?? []).filter(
    (b) => (b.accepted_actions as Record<string, string> | null)?._visit_complete === "yes",
  ).length;
  const openThreadsToday = (briefs ?? []).reduce(
    (n, b) => n + openThreadCount(b.brief_json as Brief | null),
    0,
  );

  return (
    <div>
      <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", color: "var(--brand)", textTransform: "uppercase", marginBottom: 4 }}>
        Admin
      </p>
      <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.03em", marginBottom: 8 }}>
        {clinicName}
      </h1>
      <p style={{ color: "var(--text-3)", fontSize: 14, marginBottom: 32 }}>
        Clinic-wide summary — synthesized across all clinicians (by role; individual attribution isn't tracked).
      </p>

      <MetricGroup title="Inbox triage volume & urgency mix">
        <ComparisonRow
          today={
            <>
              <Stat label="Items received" value={inboxToday.total} />
              <UrgencyStats mix={inboxToday.urgency} />
              <DispositionStats mix={inboxToday.disposition} />
            </>
          }
          allTime={
            <>
              <Stat label="Items received" value={inboxAllTime.total} />
              <UrgencyStats mix={inboxAllTime.urgency} />
              <DispositionStats mix={inboxAllTime.disposition} />
            </>
          }
        />
      </MetricGroup>

      <MetricGroup title="Task queue health">
        <ComparisonRow
          today={<StatusStats mix={statusMix(todayTasks)} />}
          allTime={<StatusStats mix={statusMix(allTasks)} />}
        />

        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
            All-time, by role
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {byRole.map((r) => (
              <div key={r.role} style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{r.role}</div>
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                  {r.open} open · {r.done} done · {r.snoozed} snoozed
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 16, fontSize: 12, color: "var(--text-3)" }}>
          Follow-up tasks generated from visits: <strong style={{ color: "var(--text-2)" }}>{visitTasks.length}</strong>
          {" "}({visitTasksOpen} open, {visitTasksDone} done)
        </div>
      </MetricGroup>

      <MetricGroup title="Visit / pre-visit prep coverage" last>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          <Stat label="Appointments today" value={totalVisitsToday} />
          <Stat label="Done" value={visitsDoneToday} sub={`${Math.max(0, totalVisitsToday - visitsDoneToday)} upcoming`} />
          <Stat label="Open threads surfaced" value={openThreadsToday} sub="from pre-visit briefs" />
        </div>
      </MetricGroup>
    </div>
  );
}

function MetricGroup({ title, children, last }: { title: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div style={{
      background: "var(--surface)", border: "1px solid var(--border)",
      borderRadius: 12, padding: "20px 24px", marginBottom: last ? 0 : 20,
    }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-2)", marginBottom: 14 }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function ComparisonRow({ today, allTime }: { today: React.ReactNode; allTime: React.ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--brand)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
          Today
        </div>
        {today}
      </div>
      <div style={{ borderLeft: "1px solid var(--border)", paddingLeft: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
          All-time
        </div>
        {allTime}
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div>
      <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-1)", lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-2)", marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 1 }}>{sub}</div>}
    </div>
  );
}

function UrgencyStats({ mix }: { mix: Record<Urgency, number> }) {
  return (
    <div style={{ marginTop: 10, fontSize: 12, color: "var(--text-2)" }}>
      <span style={{ color: "var(--critical-text)", fontWeight: 700 }}>{mix.critical}</span> critical ·{" "}
      <span style={{ color: "var(--urgent-text)", fontWeight: 700 }}>{mix.urgent}</span> urgent ·{" "}
      <span style={{ fontWeight: 700 }}>{mix.soon}</span> soon ·{" "}
      <span style={{ color: "var(--text-3)", fontWeight: 700 }}>{mix.routine}</span> routine
    </div>
  );
}

function DispositionStats({ mix }: { mix: { actioned: number; escalated: number; snoozed: number; untouched: number } }) {
  return (
    <div style={{ marginTop: 6, fontSize: 12, color: "var(--text-3)" }}>
      {mix.actioned} actioned · {mix.escalated} escalated · {mix.snoozed} snoozed · {mix.untouched} untouched
    </div>
  );
}

function StatusStats({ mix }: { mix: Record<TaskStatus, number> }) {
  return (
    <div style={{ display: "flex", gap: 20 }}>
      <Stat label="Open" value={mix.open} />
      <Stat label="Done" value={mix.done} />
      <Stat label="Snoozed" value={mix.snoozed} />
    </div>
  );
}
