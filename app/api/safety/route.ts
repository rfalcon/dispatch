import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export async function GET() {
  const db = createSupabaseServiceClient();

  // Return the most recent seeded/cached safety result
  const { data: cached } = await db
    .from("safety_results")
    .select("*")
    .order("generated_at", { ascending: false })
    .limit(1)
    .single();

  if (cached) return NextResponse.json({ loops: cached.loops_json, cached: true });

  return NextResponse.json({ error: "No safety data available. Run the seed script." }, { status: 503 });
}
