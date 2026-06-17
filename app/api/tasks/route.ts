import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const CreateSchema = z.object({
  source_kind: z.enum(["triage", "form", "referral", "safety", "consult"]),
  source_id: z.string().nullable().optional(),
  patient_id: z.string().uuid().nullable().optional(),
  patient_name: z.string(),
  title: z.string(),
  body: z.string().default(""),
  assignee: z.enum(["MD", "nurse", "MOA"]).default("MD"),
  confidence: z.enum(["high", "medium", "low"]).default("medium"),
});

const UpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "done", "snoozed"]).optional(),
  body: z.string().optional(),
  assignee: z.enum(["MD", "nurse", "MOA"]).optional(),
});

export async function GET() {
  const db = createSupabaseServiceClient();
  const { data, error } = await db
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Failed to fetch tasks" }, { status: 500 });
  return NextResponse.json({ tasks: data ?? [] });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const db = createSupabaseServiceClient();
  const { data, error } = await db.from("tasks").insert(parsed.data).select("*").single();
  if (error) return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  return NextResponse.json({ task: data });
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { id, ...updates } = parsed.data;
  const db = createSupabaseServiceClient();
  const { error } = await db.from("tasks").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
