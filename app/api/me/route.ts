import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { NextResponse } from "next/server";

const DEMO_CLINIC_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
const ADMIN_EMAIL = process.env.DISPATCH_ADMIN_EMAIL ?? "";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ profile: null }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, email, clinic_id, clinics(name)")
    .eq("id", user.id)
    .single();

  return NextResponse.json({ profile: flattenClinic(profile) });
}

// Called after login to ensure a profile row exists for this user.
export async function POST() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const svc = createSupabaseServiceClient();

  const { data: existing } = await svc
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .single();

  if (!existing) {
    const role = ADMIN_EMAIL && user.email === ADMIN_EMAIL ? "admin" : "clinician";
    await svc.from("profiles").insert({
      id: user.id,
      email: user.email,
      clinic_id: DEMO_CLINIC_ID,
      role,
    });
  }

  const { data: profile } = await svc
    .from("profiles")
    .select("id, full_name, role, email, clinic_id, clinics(name)")
    .eq("id", user.id)
    .single();

  return NextResponse.json({ profile: flattenClinic(profile) });
}

// Supabase returns the joined relation as a nested `clinics` object (or array,
// depending on the inferred relationship) — flatten to a plain `clinic_name`.
function flattenClinic(profile: Record<string, unknown> | null) {
  if (!profile) return null;
  const { clinics, ...rest } = profile;
  const clinic = Array.isArray(clinics) ? clinics[0] : clinics;
  return { ...rest, clinic_name: (clinic as { name?: string } | null)?.name ?? null };
}
