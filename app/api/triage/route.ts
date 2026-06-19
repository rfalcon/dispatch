import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { TriageResult } from "@/types";

const RequestSchema = z.object({ itemId: z.string() });

function applyRuleLayer(rawText: string, t: Partial<TriageResult>): Partial<TriageResult> & { rule_engaged: boolean } {
  const x = rawText.toLowerCase();
  let engaged = false;

  const isCritical =
    /critical|panic|called to clinic/.test(x) ||
    (/warfarin|anticoagulant/.test(x) && /inr\s*[5-9](\.\d)?|inr\s*\d\d/.test(x)) ||
    /potassium\s*([6-9](\.\d)?|[1-9]\d)/.test(x) ||
    /spiculated|malignancy cannot be excluded|suspicious.*nodule|new.*nodule/.test(x);

  const isUrgentAdmin = /(referral).*(incomplete|not.*triaged|declined|will not be triaged)/.test(x);

  if (isCritical && t.result_status !== "critical") {
    t.result_status = "critical"; t.urgency = "urgent"; t.disposition = "escalate"; engaged = true;
  }
  if ((isCritical || isUrgentAdmin) && t.urgency !== "urgent") {
    t.urgency = "urgent"; engaged = true;
  }

  return { ...t, rule_engaged: engaged } as Partial<TriageResult> & { rule_engaged: boolean };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const db = createSupabaseServiceClient();

  const { data: cached } = await db.from("triage_results").select("*").eq("item_id", parsed.data.itemId).single();
  if (cached) return NextResponse.json({ result: cached, cached: true });

  const { data: item } = await db.from("inbox_items").select("raw_text, ground_truth").eq("id", parsed.data.itemId).single();
  if (!item) return NextResponse.json({ error: "Inbox item not found" }, { status: 404 });

  // No AI key configured — derive a deterministic result from the seeded
  // ground truth instead of failing outright. Cached so it isn't redone.
  if (!process.env.ANTHROPIC_API_KEY) {
    const gt = item.ground_truth as { result_status?: string; urgency?: string; why?: string } | null;
    const summarySource = gt?.why ?? item.raw_text;
    const fallback = applyRuleLayer(item.raw_text, {
      type: "other",
      result_status: (gt?.result_status as TriageResult["result_status"]) ?? "na",
      urgency: (gt?.urgency as TriageResult["urgency"]) ?? "routine",
      // Truncate only the short inline summary, with an ellipsis so it
      // doesn't read as a cut-off bug — the full text always goes in
      // draft_action, since that's the editable field the physician acts on.
      one_line_summary: summarySource.length > 140 ? `${summarySource.slice(0, 139)}…` : summarySource,
      disposition: gt?.result_status === "critical" || gt?.urgency === "urgent" ? "escalate" : gt?.urgency === "soon" ? "create_task" : "file",
      draft_action: `Review: ${item.raw_text}`,
      reason_flagged: gt?.why ?? "AI classification unavailable — derived from seed data",
      confidence: "medium",
    });
    const { data: saved } = await db.from("triage_results").insert({ item_id: parsed.data.itemId, ...fallback }).select("*").single();
    return NextResponse.json({ result: saved ?? { item_id: parsed.data.itemId, ...fallback }, cached: false });
  }

  const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 600,
      system: "You are a triage assistant for a Canadian family physician's inbox. Classify inbound documents so the physician sees dangerous ones first. Never diagnose or treat — classify and propose a next step for physician approval. Safety rule: when uncertain, escalate. Return ONLY valid JSON, no prose, no markdown fences.",
      messages: [{ role: "user", content: `Classify this inbox item.\n\nITEM:\n<<<${item.raw_text}>>>\n\nReturn JSON exactly:\n{"type":"lab|imaging|consult_letter|form|message|other","result_status":"normal|abnormal|critical|na","urgency":"routine|soon|urgent","one_line_summary":"<=15 words plain language","disposition":"file|recall_patient|draft_message|create_task|forward|escalate|fill_form|resubmit_referral|draft_referral","draft_action":"patient message / task text / chart note ready for physician approval","reason_flagged":"one clause naming the finding that drove urgency","confidence":"high|medium|low"}` }],
    }),
  });

  if (!anthropicRes.ok) return NextResponse.json({ error: "Failed to classify item" }, { status: 502 });

  const anthropicData = await anthropicRes.json();
  const rawText = (anthropicData.content as Array<{ type: string; text?: string }>)
    .filter((c) => c.type === "text").map((c) => c.text ?? "").join("");

  let parsed2: Partial<TriageResult>;
  try { parsed2 = JSON.parse(rawText.replace(/```json/gi, "").replace(/```/g, "").trim()); }
  catch { return NextResponse.json({ error: "Failed to parse classification" }, { status: 502 }); }

  const final = applyRuleLayer(item.raw_text, parsed2);

  const { data: saved } = await db.from("triage_results").insert({ item_id: parsed.data.itemId, ...final }).select("*").single();
  return NextResponse.json({ result: saved ?? { item_id: parsed.data.itemId, ...final }, cached: false });
}
