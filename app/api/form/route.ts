import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const RequestSchema = z.object({ itemId: z.string() });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const db = createSupabaseServiceClient();

  // Cached-first — always true for pre-seeded demo items
  const { data: cached } = await db.from("form_results").select("*").eq("item_id", parsed.data.itemId).single();
  if (cached) return NextResponse.json({ result: cached, cached: true });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "No form result available. Run the seed script." }, { status: 503 });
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
      max_tokens: 1200,
      system: "You are a medical form-fill assistant for a Canadian family physician. Populate form fields from patient chart data. For each field provide a source citation from the chart. Flag any field where information is absent or requires physician judgment. Never invent clinical facts. Return ONLY valid JSON.",
      messages: [{
        role: "user",
        content: `FORM REQUEST:\n${item.raw_text}\n\nPATIENT: ${item.patient_name}\n\nCHART ENCOUNTERS:\n<<<${encounterContext || "No encounters on file"}>>>\n\nReturn JSON:\n{"form_name":"string","fields":[{"label":"field name","value":"populated value or empty string","source":"chart reference or 'physician judgement required'","flagged":true|false}],"confidence":"high|medium|low"}`,
      }],
    }),
  });

  if (!anthropicRes.ok) return NextResponse.json({ error: "Failed to fill form" }, { status: 502 });

  const anthropicData = await anthropicRes.json();
  const rawText = (anthropicData.content as Array<{ type: string; text?: string }>)
    .filter((c) => c.type === "text").map((c) => c.text ?? "").join("");

  let result;
  try { result = JSON.parse(rawText.replace(/```json/gi, "").replace(/```/g, "").trim()); }
  catch { return NextResponse.json({ error: "Failed to parse form result" }, { status: 502 }); }

  const { data: saved } = await db.from("form_results").insert({ item_id: parsed.data.itemId, ...result }).select("*").single();
  return NextResponse.json({ result: saved ?? result, cached: false });
}
