import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const LEVELS = ["critical", "urgent", "soon", "routine"] as const;
const LEVEL_LABEL: Record<(typeof LEVELS)[number], string> = {
  critical: "Critical", urgent: "Urgent", soon: "Review soon", routine: "Routine",
};

const RequestSchema = z.object({
  triageResultId: z.string().uuid(),
  itemId: z.string(),
  patientName: z.string(),
  patientUuid: z.string().uuid().nullable().optional(),
  level: z.enum(LEVELS),
  reason: z.string().min(1, "A reason is required"),
});

// Clinicians can override the AI's urgency call, but we don't fabricate a
// result_status we don't know — "critical" is the only level that implies
// one. Downgrading off critical drops it to "abnormal" (the finding is still
// real, it just doesn't need same-day action); anything else keeps whatever
// result_status the AI already assigned.
function applyLevel(level: (typeof LEVELS)[number], currentResultStatus: string) {
  if (level === "critical") return { result_status: "critical", urgency: "urgent" as const };
  const result_status = currentResultStatus === "critical" ? "abnormal" : currentResultStatus;
  return { result_status, urgency: level };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });

  const { triageResultId, itemId, patientName, patientUuid, level, reason } = parsed.data;
  const db = createSupabaseServiceClient();

  const { data: current, error: fetchErr } = await db
    .from("triage_results")
    .select("result_status, urgency, reason_flagged")
    .eq("id", triageResultId)
    .single();
  if (fetchErr || !current) return NextResponse.json({ error: "Triage result not found" }, { status: 404 });

  const oldLevel = current.result_status === "critical" ? "critical" : (current.urgency as (typeof LEVELS)[number]);
  const { result_status, urgency } = applyLevel(level, current.result_status);

  const { data: updated, error: updateErr } = await db
    .from("triage_results")
    .update({
      result_status,
      urgency,
      reason_flagged: `Clinician override (was ${LEVEL_LABEL[oldLevel]}): ${reason}`,
    })
    .eq("id", triageResultId)
    .select("*")
    .single();
  if (updateErr) return NextResponse.json({ error: "Failed to save override" }, { status: 500 });

  await db.from("tasks").insert({
    source_kind: "triage",
    source_id: itemId,
    patient_id: patientUuid ?? null,
    patient_name: patientName,
    title: `Urgency override: ${LEVEL_LABEL[oldLevel]} → ${LEVEL_LABEL[level]}`,
    body: `Reason: ${reason}\n\nOriginal AI assessment: ${current.result_status}/${current.urgency} — "${current.reason_flagged}"`,
    assignee: "MD",
    status: "done",
    confidence: "high",
  });

  return NextResponse.json({ result: updated });
}
