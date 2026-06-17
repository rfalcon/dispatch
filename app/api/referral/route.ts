import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const RequestSchema = z.object({ itemId: z.string() });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const db = createSupabaseServiceClient();

  const { data: cached } = await db.from("referral_results").select("*").eq("item_id", parsed.data.itemId).single();
  if (cached) return NextResponse.json({ result: cached, cached: true });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "No referral result available. Run the seed script." }, { status: 503 });
  }

  const { data: item } = await db
    .from("inbox_items")
    .select("raw_text, patient_name, patient_uuid")
    .eq("id", parsed.data.itemId)
    .single();
  if (!item) return NextResponse.json({ error: "Inbox item not found" }, { status: 404 });

  let encounterContext = "";
  if (item.patient_uuid) {
    const { data: encounters } = await db
      .from("encounters")
      .select("date, source, note")
      .eq("patient_id", item.patient_uuid)
      .order("date");
    encounterContext = (encounters ?? [])
      .map((e: { date: string; source: string; note: string }) => `[${e.date} · ${e.source}] ${e.note}`)
      .join("\n");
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
      max_tokens: 1500,
      system: "You are a referral assistant for a Canadian family physician. When a referral is rejected for missing information, regenerate it addressing all noted gaps using chart data. Pick the most appropriate clinic based on urgency. Return ONLY valid JSON.",
      messages: [{
        role: "user",
        content: `REJECTION NOTICE:\n${item.raw_text}\n\nPATIENT: ${item.patient_name}\n\nCHART ENCOUNTERS:\n<<<${encounterContext || "No encounters on file"}>>>\n\nRegenerate the referral addressing all rejection reasons. Return JSON:\n{"clinic":"clinic name and rationale","referral_text":"full referral letter text","addressed_gaps":["gap 1 addressed","gap 2 addressed"],"confidence":"high|medium|low"}`,
      }],
    }),
  });

  if (!anthropicRes.ok) return NextResponse.json({ error: "Failed to generate referral" }, { status: 502 });

  const anthropicData = await anthropicRes.json();
  const rawText = (anthropicData.content as Array<{ type: string; text?: string }>)
    .filter((c) => c.type === "text").map((c) => c.text ?? "").join("");

  let result;
  try { result = JSON.parse(rawText.replace(/```json/gi, "").replace(/```/g, "").trim()); }
  catch { return NextResponse.json({ error: "Failed to parse referral" }, { status: 502 }); }

  const { data: saved } = await db.from("referral_results").insert({ item_id: parsed.data.itemId, ...result }).select("*").single();
  return NextResponse.json({ result: saved ?? result, cached: false });
}
