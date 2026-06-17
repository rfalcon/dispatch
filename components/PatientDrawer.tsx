"use client";

import { useEffect, useState } from "react";
import type { Brief } from "@/types";
import ConfidenceBadge from "./ConfidenceBadge";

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
            {brief.topics.map((topic, i) => (
              <div key={i} style={{
                background: "var(--bg)", border: "1px solid var(--border)",
                borderRadius: 8, padding: "12px 14px", marginBottom: 10,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{topic.topic}</span>
                  <span style={{ fontSize: 11, color: "var(--text-3)", flexShrink: 0 }}>{topic.last_touchpoint}</span>
                </div>

                <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>
                  {topic.story_so_far}
                </p>

                {topic.open_threads.length > 0 && (
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--urgent-text)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                      Open threads
                    </div>
                    {topic.open_threads.map((t, j) => (
                      <div key={j} style={{ fontSize: 12, color: "var(--urgent-text)", display: "flex", gap: 6, marginBottom: 2 }}>
                        <span>↳</span><span>{t}</span>
                      </div>
                    ))}
                  </div>
                )}

                {topic.suggested_actions.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--brand)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                      Suggested today
                    </div>
                    {topic.suggested_actions.map((a, j) => (
                      <div key={j} style={{ fontSize: 12, color: "var(--text-2)", display: "flex", gap: 6, marginBottom: 2 }}>
                        <span style={{ color: "var(--brand)" }}>·</span><span>{a}</span>
                      </div>
                    ))}
                  </div>
                )}

                {topic.sources.length > 0 && (
                  <div style={{ marginTop: 8, fontSize: 11, color: "var(--text-3)" }}>
                    Sources: {topic.sources.join(", ")}
                  </div>
                )}
              </div>
            ))}

            {brief.also_worth_noting.length > 0 && (
              <div style={{
                background: "var(--urgent-bg)", border: "1px solid var(--urgent-border)",
                borderRadius: 8, padding: "10px 14px",
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--urgent-text)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
                  Also worth noting
                </div>
                {brief.also_worth_noting.map((note, i) => (
                  <div key={i} style={{ fontSize: 12, color: "var(--urgent-text)", marginBottom: 3 }}>· {note}</div>
                ))}
              </div>
            )}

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
