"use client";

import { useEffect, useState } from "react";

interface Profile {
  id: string;
  full_name: string | null;
  role: string;
  email: string | null;
}

export default function AdminPage() {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    fetch("/api/me").then((r) => r.json()).then(({ profile }) => setProfile(profile));
  }, []);

  if (profile && profile.role !== "admin") {
    return (
      <div style={{ padding: "48px 0", color: "var(--text-3)", fontSize: 14 }}>
        You don't have permission to view this page.
      </div>
    );
  }

  return (
    <div>
      <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", color: "var(--brand)", textTransform: "uppercase", marginBottom: 4 }}>
        Admin
      </p>
      <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.03em", marginBottom: 8 }}>
        Ottawa Family Medicine
      </h1>
      <p style={{ color: "var(--text-3)", fontSize: 14, marginBottom: 40 }}>
        Clinic administration — analytics and team management coming soon.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 40 }}>
        {[
          { label: "Inbox items processed", value: "—", note: "last 30 days" },
          { label: "Critical findings caught", value: "—", note: "via rule engine" },
          { label: "Tasks completed", value: "—", note: "by all clinicians" },
        ].map((stat) => (
          <div key={stat.label} style={{
            background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: 12, padding: "20px 24px",
          }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-1)", marginBottom: 4 }}>
              {stat.value}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-2)" }}>{stat.label}</div>
            <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>{stat.note}</div>
          </div>
        ))}
      </div>

      <div style={{
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: 12, padding: "24px", color: "var(--text-3)", fontSize: 14, lineHeight: 1.6,
      }}>
        <strong style={{ color: "var(--text-2)" }}>Planned for this section</strong>
        <ul style={{ marginTop: 8, paddingLeft: 20 }}>
          <li>Clinician activity log — items processed, tasks created, actions taken</li>
          <li>Inbox throughput over time — triage accuracy vs ground truth</li>
          <li>Safety net loop closure rate — open loops resolved per week</li>
          <li>Team management — invite clinicians, assign roles</li>
          <li>Per-clinician workload view — useful for MD + MOA + nurse triage delegation</li>
        </ul>
      </div>
    </div>
  );
}
