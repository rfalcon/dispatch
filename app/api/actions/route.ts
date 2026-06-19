import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const RequestSchema = z.object({
  itemId: z.string(),
  triageResultId: z.string().uuid(),
  decision: z.enum(["actioned", "escalated", "snoozed"]),
  // Set when the caller already created its own task (e.g. form-fill,
  // referral resubmission) — this call then only records the resolution.
  skipTask: z.boolean().default(false),
  // Task creation fields — required unless skipTask is set
  patientName: z.string(),
  title: z.string().default(""),
  body: z.string().default(""),
  assignee: z.enum(["MD", "nurse", "MOA"]).default("MD"),
  confidence: z.enum(["high", "medium", "low"]).default("high"),
  sourceKind: z.enum(["triage", "form", "referral", "safety", "consult"]).default("triage"),
  patientUuid: z.string().uuid().nullable().optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const db = createSupabaseServiceClient();
  const { itemId, triageResultId, decision, skipTask, patientName, title, body: taskBody, assignee, confidence, sourceKind, patientUuid } = parsed.data;

  const actionInsert = db.from("triage_actions").insert({ item_id: itemId, triage_result_id: triageResultId, decision });

  if (skipTask) {
    const { error } = await actionInsert;
    if (error) return NextResponse.json({ error: "Failed to record action" }, { status: 500 });
    return NextResponse.json({ ok: true, taskId: null });
  }

  const [actionResult, taskResult] = await Promise.all([
    actionInsert,
    db.from("tasks").insert({
      source_kind: sourceKind,
      source_id: itemId,
      patient_id: patientUuid ?? null,
      patient_name: patientName,
      title,
      body: taskBody,
      assignee,
      status: "open",
      confidence,
    }).select("id").single(),
  ]);

  if (actionResult.error) return NextResponse.json({ error: "Failed to record action" }, { status: 500 });

  return NextResponse.json({ ok: true, taskId: taskResult.data?.id ?? null });
}
