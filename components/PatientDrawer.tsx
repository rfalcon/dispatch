"use client";

import { useEffect, useState } from "react";
import type { Brief } from "@/types";
import ConfidenceBadge from "./ConfidenceBadge";
import BriefTopics from "./BriefTopics";

interface Props {
  patientUuid: string;
  patientName: string;
  onClose: () => void;
}

export default function PatientDrawer({ patientUuid, patientName, onClose }: Props) {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true); setError(""); setBrief(null);
    fetch("/api/catchup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patientId: patientUuid }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.brief) setBrief(data.brief);
        else setError(data.error ?? "Failed to load brief");
      })
      .catch(() => setError("Network error"))
      .finally(() => setLoading(false));
  }, [patientUuid]);

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="drawer">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--brand)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Patient context
            </div>
            <h2 style={{ margin: "2px 0 0", fontSize: 18, fontWeight: 700 }}>{patientName}</h2>
          </div>
          <button
            onClick={onClose}
            style={{ fontSize: 18, color: "var(--text-3)", padding: "0 4px", lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        {loading && (
          <div style={{ color: "var(--text-3)", fontSize: 13, padding: "24px 0", textAlign: "center" }}>
            Loading catch-up brief…
          </div>
        )}

        {error && (
          <div style={{ color: "var(--critical-text)", fontSize: 13 }}>{error}</div>
        )}

        {brief && (
          <>
            <BriefTopics brief={brief} />

            <div style={{ marginTop: 12 }}>
              <ConfidenceBadge confidence="high" />
              <span style={{ fontSize: 11, color: "var(--text-3)", marginLeft: 8 }}>AI-generated · physician review required</span>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
