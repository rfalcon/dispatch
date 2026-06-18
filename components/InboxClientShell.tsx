"use client";

import { useState } from "react";
import type { InboxItem } from "@/types";
import InboxItemRow from "./InboxItem";
import PatientDrawer from "./PatientDrawer";
import { useInterruptMode } from "./AppShell";

function SummaryCards({ items }: { items: InboxItem[] }) {
  const critical = items.filter((i) => i.ground_truth?.result_status === "critical").length;
  const urgent   = items.filter((i) => i.ground_truth?.urgency === "urgent" && i.ground_truth?.result_status !== "critical").length;
  const soon     = items.filter((i) => i.ground_truth?.urgency === "soon").length;
  const routine  = items.filter((i) => i.ground_truth?.urgency === "routine").length;

  const cards = [
    {
      label: "Critical",
      value: critical,
      description: "Needs action now",
      bg: "var(--critical-bg)",
      border: "var(--critical-border)",
      valueColor: "var(--critical-text)",
    },
    {
      label: "Urgent",
      value: urgent,
      description: "Same-day response",
      bg: "var(--urgent-bg)",
      border: "var(--urgent-border)",
      valueColor: "var(--urgent-text)",
    },
    {
      label: "Review soon",
      value: soon,
      description: "Within 1–3 days",
      bg: "#fffbf0",
      border: "#fde68a",
      valueColor: "#78350f",
    },
    {
      label: "Routine",
      value: routine,
      description: "File or delegate",
      bg: "var(--surface-hover)",
      border: "var(--border)",
      valueColor: "var(--text-2)",
    },
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 24 }}>
      {cards.map((c) => (
        <div
          key={c.label}
          style={{
            background: c.bg,
            border: `1px solid ${c.border}`,
            borderRadius: 10,
            padding: "12px 14px",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--text-3)", marginBottom: 4 }}>
            {c.label}
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1, color: c.valueColor }}>
            {c.value}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4 }}>
            {c.description}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function InboxClientShell({ items }: { items: InboxItem[] }) {
  const [drawerPatient, setDrawerPatient] = useState<{ uuid: string; name: string } | null>(null);
  const noInterrupt = useInterruptMode();

  const visible = noInterrupt
    ? items.filter((i) => (i.ground_truth?.urgency ?? "routine") !== "routine")
    : items;

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--brand)" }}>
          Today · {new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}
        </div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 600, margin: "2px 0 0", letterSpacing: "-0.01em", color: "var(--text)" }}>
          Inbox
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-3)", margin: "4px 0 0" }}>
          {noInterrupt
            ? `${visible.length} of ${items.length} items · routine items hidden`
            : `${items.length} items · triaged, ranked, and routed by AI`}
        </p>
      </div>

      <SummaryCards items={items} />

      <div>
        {visible.map((item) => (
          <InboxItemRow
            key={item.id}
            item={item}
            onOpenDrawer={(uuid, name) => setDrawerPatient({ uuid, name })}
          />
        ))}
      </div>

      {drawerPatient && (
        <PatientDrawer
          patientUuid={drawerPatient.uuid}
          patientName={drawerPatient.name}
          onClose={() => setDrawerPatient(null)}
        />
      )}
    </>
  );
}
