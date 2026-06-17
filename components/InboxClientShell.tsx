"use client";

import { useState } from "react";
import type { InboxItem } from "@/types";
import InboxItemRow from "./InboxItem";
import PatientDrawer from "./PatientDrawer";

export default function InboxClientShell({ items }: { items: InboxItem[] }) {
  const [drawerPatient, setDrawerPatient] = useState<{ uuid: string; name: string } | null>(null);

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
          {items.length} items · triaged, ranked, and routed — tap any item to review
        </p>
      </div>

      <div>
        {items.map((item) => (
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
