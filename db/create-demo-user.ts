import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const DEMO_CLINIC_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
const DEMO_EMAIL = "dispatch_demo@dispatch.app";
const DEMO_PASSWORD = "dispatch";

async function main() {
  const { data: list } = await db.auth.admin.listUsers();
  let user = list?.users.find((u) => u.email === DEMO_EMAIL);

  if (!user) {
    const { data, error } = await db.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (error || !data.user) {
      console.error("Failed to create auth user:", error);
      process.exit(1);
    }
    user = data.user;
    console.log(`Created auth user ${user.id}`);
  } else {
    await db.auth.admin.updateUserById(user.id, { password: DEMO_PASSWORD });
    console.log(`Auth user already existed (${user.id}) — password reset`);
  }

  const { error: profileErr } = await db.from("profiles").upsert({
    id: user.id,
    email: DEMO_EMAIL,
    clinic_id: DEMO_CLINIC_ID,
    role: "clinician",
    full_name: "Demo Clinician",
  });

  if (profileErr) {
    console.error("Failed to upsert profile:", profileErr);
    process.exit(1);
  }

  console.log(`Profile linked to clinic ${DEMO_CLINIC_ID}`);
  console.log(`\nDemo login ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main();
