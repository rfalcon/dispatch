import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { Brief } from "@/types";

const RequestSchema = z.object({
  appointmentId: z.string().uuid(),
  done: z.boolean(),
});

// Visit completion is stored on briefs.accepted_actions (a jsonb column that
// already exists for this purpose) instead of a new appointments.status
// column — this project's Supabase instance only exposes the REST API, with
// no DDL access available to add a column.
export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { appointmentId, done } = parsed.data;
  const db = createSupabaseServiceClient();

  const { data: appt } = await db
    .from("appointments")
    .select("patient_id, patient:patients(name)")
    .eq("id", appointmentId)
    .single();
  if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });

  const { data: existingBrief } = await db
    .from("briefs")
    .select("id, brief_json, accepted_actions")
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  const acceptedActions: Record<string, string> = { ...(existingBrief?.accepted_actions ?? {}) };
  acceptedActions._visit_complete = done ? "yes" : "no";

  let tasksCreated = 0;

  // The first time a visit is marked done, convert its brief's open threads
  // into follow-up tasks — same "don't let it just be text" principle as
  // actioning an inbox item — so nothing from the visit falls through the
  // cracks once the patient has left.
  if (done && acceptedActions._tasks_created !== "yes") {
    const brief = existingBrief?.brief_json as Brief | undefined;
    const openThreads = brief?.topics.flatMap((t) => t.open_threads) ?? [];
    if (openThreads.length > 0) {
      const patient = Array.isArray(appt.patient) ? appt.patient[0] : appt.patient;
      const { error: taskErr } = await db.from("tasks").insert(
        openThreads.map((thread) => ({
          // "consult" is the closest existing source_kind to "arising from a
          // clinical encounter" — adding a dedicated "visit" kind would need
          // a DB migration this project can't run (see comment above).
          source_kind: "consult" as const,
          source_id: appointmentId,
          patient_id: appt.patient_id,
          patient_name: patient?.name ?? "Unknown patient",
          title: `Follow up: ${thread}`,
          body: "",
          assignee: "nurse" as const,
          status: "open" as const,
          confidence: "high" as const,
        })),
      );
      if (taskErr) return NextResponse.json({ error: "Failed to create follow-up tasks" }, { status: 500 });
      tasksCreated = openThreads.length;
      acceptedActions._tasks_created = "yes";
    }
  }

  if (existingBrief) {
    const { error } = await db.from("briefs").update({ accepted_actions: acceptedActions }).eq("id", existingBrief.id);
    if (error) return NextResponse.json({ error: "Failed to update visit status" }, { status: 500 });
  } else {
    const { error } = await db.from("briefs").insert({
      appointment_id: appointmentId,
      brief_json: { topics: [], also_worth_noting: [] },
      accepted_actions: acceptedActions,
    });
    if (error) return NextResponse.json({ error: "Failed to update visit status" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, tasksCreated });
}
