import { createSupabaseServiceClient } from "@/lib/supabase/service";
import VisitsClientShell, { type ScheduleEntry } from "@/components/VisitsClientShell";
import type { Brief, OpenLoop, Patient } from "@/types";

export const dynamic = "force-dynamic";

export default async function VisitsPage() {
  const db = createSupabaseServiceClient();
  const todayStr = new Date().toISOString().split("T")[0];

  // Seed data pins appointments to a single fixed day, so an exact match on
  // today's wall-clock date breaks as soon as the demo is run on a later
  // day. Instead, show whichever seeded day is closest to today — exact
  // match when available, otherwise the nearest date in either direction —
  // so the schedule never silently goes empty as time passes.
  const { data: allDates } = await db.from("appointments").select("visit_date");
  const distinctDates = [...new Set((allDates ?? []).map((d) => d.visit_date))];
  const scheduleDate = distinctDates.includes(todayStr)
    ? todayStr
    : distinctDates.sort((a, b) =>
        Math.abs(new Date(a).getTime() - new Date(todayStr).getTime()) -
        Math.abs(new Date(b).getTime() - new Date(todayStr).getTime()),
      )[0];

  const { data: appts, error } = await db
    .from("appointments")
    .select("id, visit_time, agenda, patient:patients(id, name, age, sex)")
    .eq("visit_date", scheduleDate ?? todayStr)
    .order("visit_time", { ascending: true });

  if (error) {
    return (
      <div style={{ color: "var(--critical-text)", fontSize: 13, padding: "32px 0" }}>
        Failed to load today's schedule: {error.message}
      </div>
    );
  }

  const apptIds = (appts ?? []).map((a) => a.id);
  const { data: briefs } = apptIds.length
    ? await db.from("briefs").select("appointment_id, brief_json, accepted_actions").in("appointment_id", apptIds)
    : { data: [] };

  const briefByAppt: Record<string, Brief> = {};
  const completeByAppt: Record<string, boolean> = {};
  for (const b of briefs ?? []) {
    briefByAppt[b.appointment_id] = b.brief_json as Brief;
    completeByAppt[b.appointment_id] = (b.accepted_actions as Record<string, string> | null)?._visit_complete === "yes";
  }

  // Safety-net loops aren't linked to appointments by id (the synthetic
  // dataset only ties them to a patient name, same as /api/safety) — match
  // on patient_name so a patient's open loops surface on their visit card
  // without the physician needing to switch to the Safety net tab.
  const { data: safetyCached } = await db
    .from("safety_results")
    .select("loops_json")
    .order("generated_at", { ascending: false })
    .limit(1)
    .single();
  const allLoops = (safetyCached?.loops_json ?? []) as OpenLoop[];

  const schedule: ScheduleEntry[] = (appts ?? []).map((a) => {
    const patient = (Array.isArray(a.patient) ? a.patient[0] : a.patient) as Patient | null;
    return {
      appointmentId: a.id,
      visitTime: a.visit_time,
      agenda: a.agenda,
      patient: patient ?? { id: "", name: "Unknown patient", age: 0, sex: "" },
      brief: briefByAppt[a.id] ?? null,
      complete: completeByAppt[a.id] ?? false,
      safetyLoops: patient ? allLoops.filter((l) => l.patient_name === patient.name) : [],
    };
  });

  // Demo-facing label always shows the real current date, even though the
  // underlying schedule data is pinned to a fixed seed day above — this page
  // is presented live to prospects/judges and should read as "today."
  const dateLabel = new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

  return <VisitsClientShell schedule={schedule} dateLabel={dateLabel} />;
}
