import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { Brief } from "@/types";

const ByAppointmentSchema = z.object({ appointmentId: z.string().uuid() });
const ByPatientSchema = z.object({ patientId: z.string().uuid() });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  // Support lookup by appointmentId (pre-visit panel) or patientId (from inbox drawer)
  const byAppt = ByAppointmentSchema.safeParse(body);
  const byPatient = ByPatientSchema.safeParse(body);

  if (!byAppt.success && !byPatient.success) {
    return NextResponse.json({ error: "Provide appointmentId or patientId" }, { status: 400 });
  }

  const db = createSupabaseServiceClient();

  if (byAppt.success) {
    const { appointmentId } = byAppt.data;

    const { data: appt } = await db
      .from("appointments")
      .select("*, patient:patients(*)")
      .eq("id", appointmentId)
      .single();
    if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });

    const { data: cached } = await db.from("briefs").select("*").eq("appointment_id", appointmentId).single();
    if (cached) return NextResponse.json({ brief: cached.brief_json, briefId: cached.id, cached: true });

    return generateBrief(db, appt, appointmentId);
  }

  // By patientId — used when opening drawer from inbox item
  const patientId = byPatient.data!.patientId;

  const { data: patient } = await db.from("patients").select("*").eq("id", patientId).single();
  if (!patient) return NextResponse.json({ error: "Patient not found" }, { status: 404 });

  // Look for a brief on today's appointment if one exists
  const today = new Date().toISOString().split("T")[0];
  const { data: todayAppt } = await db
    .from("appointments")
    .select("id")
    .eq("patient_id", patientId)
    .eq("visit_date", today)
    .single();

  if (todayAppt) {
    const { data: cached } = await db.from("briefs").select("*").eq("appointment_id", todayAppt.id).single();
    if (cached) return NextResponse.json({ brief: cached.brief_json, briefId: cached.id, cached: true });
  }

  // No appointment today — generate an ad-hoc brief from encounter history
  const fakeAppt = { id: null, agenda: "inbox review — no scheduled visit today", patient };
  return generateBrief(db, fakeAppt as Parameters<typeof generateBrief>[1], null, patientId);
}

async function generateBrief(
  db: ReturnType<typeof createSupabaseServiceClient>,
  appt: { id: string | null; agenda: string; patient: { id: string; name: string } | { id: string; name: string }[] },
  appointmentId: string | null,
  patientId?: string,
) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "No brief available. Run the seed script." }, { status: 503 });
  }

  const patient = Array.isArray(appt.patient) ? appt.patient[0] : appt.patient;
  const pid = patientId ?? patient.id;

  const { data: encounters } = await db
    .from("encounters")
    .select("date, source, note")
    .eq("patient_id", pid)
    .order("date");

  const encounterText = (encounters ?? [])
    .map((e: { date: string; source: string; note: string }) => `[${e.date} · ${e.source}] ${e.note}`)
    .join("\n");

  const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1200,
      system: "You help a Canadian family physician catch up in 30 seconds before a visit or inbox review. Thread encounters relevant to each agenda topic. For each topic give a tight story-so-far, what's been tried, what's still unresolved, and suggested talking points. Suggestions are for the physician to consider — never directives. Return ONLY JSON, no prose.",
      messages: [{
        role: "user",
        content: `STATED AGENDA: "${appt.agenda}"\n\nPAST ENCOUNTERS (oldest first):\n<<<${encounterText || "No encounters on file"}>>>\n\nReturn JSON:\n{"topics":[{"topic":"short label","last_touchpoint":"date + one phrase","story_so_far":"<=2 sentences","tried":["<=3 items"],"open_threads":["<=3"],"suggested_actions":["<=3"],"sources":["YYYY-MM-DD dates used"]}],"also_worth_noting":["<=2 flags or empty"]}`,
      }],
    }),
  });

  if (!anthropicRes.ok) return NextResponse.json({ error: "Failed to generate brief" }, { status: 502 });

  const anthropicData = await anthropicRes.json();
  const rawText = (anthropicData.content as Array<{ type: string; text?: string }>)
    .filter((c) => c.type === "text").map((c) => c.text ?? "").join("");

  let brief: Brief;
  try { brief = JSON.parse(rawText.replace(/```json/gi, "").replace(/```/g, "").trim()); }
  catch { return NextResponse.json({ error: "Failed to parse brief" }, { status: 502 }); }

  if (appointmentId) {
    const { data: savedBrief } = await db.from("briefs").insert({ appointment_id: appointmentId, brief_json: brief }).select("id").single();
    return NextResponse.json({ brief, briefId: savedBrief?.id ?? null, cached: false });
  }

  return NextResponse.json({ brief, briefId: null, cached: false });
}
