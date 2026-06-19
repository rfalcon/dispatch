"use client";

import { useState } from "react";
import type { Brief, Patient } from "@/types";
import BriefTopics from "./BriefTopics";
import ConfidenceBadge from "./ConfidenceBadge";

export interface ScheduleEntry {
  appointmentId: string;
  visitTime: string;
  agenda: string;
  patient: Patient;
  brief: Brief | null;
}

function openThreadCount(brief: Brief | null): number {
  if (!brief) return 0;
  return brief.topics.reduce((n, t) => n + t.open_threads.length, 0);
}

export default function TodayClientShell({ schedule, dateLabel }: { schedule: ScheduleEntry[]; dateLabel: string }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totalOpenThreads = schedule.reduce((n, s) => n + openThreadCount(s.brief), 0);
  const flagged = schedule.filter((s) => (s.brief?.also_worth_noting.length ?? 0) > 0).length;

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--brand)" }}>
          {dateLabel}
        </div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 600, margin: "2px 0 0", letterSpacing: "-0.01em", color: "var(--text)" }}>
          Today's schedule
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-3)", margin: "4px 0 0" }}>
          {schedule.length} appointment{schedule.length === 1 ? "" : "s"}
          {totalOpenThreads > 0 && ` · ${totalOpenThreads} open thread${totalOpenThreads === 1 ? "" : "s"} to review`}
          {flagged > 0 && ` · ${flagged} flagged`}
          {" "}· prepped from chart history before patients arrive
        </p>
      </div>

      {schedule.length === 0 && (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
          No appointments scheduled for today.
        </div>
      )}

      <div>
        {schedule.map((entry) => {
          const expanded = expandedId === entry.appointmentId;
          const threads = openThreadCount(entry.brief);
          const flags = entry.brief?.also_worth_noting ?? [];

          return (
            <div key={entry.appointmentId} style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderLeft: `3px solid ${flags.length > 0 ? "var(--urgent-border)" : "var(--border-strong)"}`,
              borderRadius: 8,
              marginBottom: 6,
            }}>
              <button
                onClick={() => setExpandedId(expanded ? null : entry.appointmentId)}
                style={{
                  display: "flex", alignItems: "flex-start", gap: 10,
                  width: "100%", padding: "12px 14px", textAlign: "left",
                  borderRadius: expanded ? "8px 8px 0 0" : 8,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-3)", minWidth: 48, marginTop: 1 }}>
                  {entry.visitTime}
                </span>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{entry.patient.name}</span>
                    <span style={{ color: "var(--text-3)", fontSize: 12 }}>
                      {entry.patient.age}{entry.patient.sex}
                    </span>
                    {threads > 0 && (
                      <span style={{
                        fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
                        padding: "1px 5px", borderRadius: 3,
                        color: "var(--urgent-text)", border: "1px solid var(--urgent-border)",
                        opacity: 0.85,
                      }}>
                        {threads} OPEN THREAD{threads === 1 ? "" : "S"}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2, fontStyle: "italic" }}>
                    "{entry.agenda}"
                  </div>
                  {flags.length > 0 && (
                    <div style={{ fontSize: 12, color: "var(--urgent-text)", marginTop: 4 }}>
                      ⚠ {flags[0]}
                    </div>
                  )}
                </div>

                <span style={{ fontSize: 12, color: "var(--text-3)", flexShrink: 0, marginTop: 2 }}>
                  {expanded ? "▾" : "▸"}
                </span>
              </button>

              {expanded && (
                <div style={{ borderTop: "1px solid var(--border)", padding: "14px" }}>
                  {entry.brief ? (
                    <>
                      <BriefTopics brief={entry.brief} />
                      <div style={{ marginTop: 12 }}>
                        <ConfidenceBadge confidence="high" />
                        <span style={{ fontSize: 11, color: "var(--text-3)", marginLeft: 8 }}>
                          AI-generated · physician review required
                        </span>
                      </div>
                    </>
                  ) : (
                    <div style={{ color: "var(--text-3)", fontSize: 13 }}>
                      No catch-up brief on file for this patient yet.
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
