import { createSupabaseServiceClient } from "@/lib/supabase/service";
import VisitsClientShell, { type ScheduleEntry } from "@/components/VisitsClientShell";
import type { Brief, Patient } from "@/types";

export const dynamic = "force-dynamic";

export default async function VisitsPage() {
  const db = createSupabaseServiceClient();
  const todayStr = new Date().toISOString().split("T")[0];

  const { data: appts, error } = await db
    .from("appointments")
    .select("id, visit_time, agenda, patient:patients(id, name, age, sex)")
    .eq("visit_date", todayStr)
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

  const schedule: ScheduleEntry[] = (appts ?? []).map((a) => {
    const patient = (Array.isArray(a.patient) ? a.patient[0] : a.patient) as Patient | null;
    return {
      appointmentId: a.id,
      visitTime: a.visit_time,
      agenda: a.agenda,
      patient: patient ?? { id: "", name: "Unknown patient", age: 0, sex: "" },
      brief: briefByAppt[a.id] ?? null,
      complete: completeByAppt[a.id] ?? false,
    };
  });

  return <VisitsClientShell schedule={schedule} dateLabel={new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })} />;
}
