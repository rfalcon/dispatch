import type { Brief } from "@/types";

// Shared by VisitsClientShell (client) and the admin summary page (server) —
// kept here, a plain non-"use client" module, so server components can call
// it directly without pulling in VisitsClientShell's client bundle.
export function openThreadCount(brief: Brief | null): number {
  if (!brief) return 0;
  return brief.topics.reduce((n, t) => n + t.open_threads.length, 0);
}

// Shared with PatientDrawer — same rendering for a catch-up brief's topics
// and flags, used both reactively (inbox patient context) and proactively
// (pre-visit schedule). `actionsLabel` lets a caller reframe suggested_actions
// for its context — e.g. Visits shows these as point-of-care guidance to
// reference while the patient is in the room, not just a pre-visit to-do.
export default function BriefTopics({ brief, actionsLabel = "Suggested today" }: { brief: Brief; actionsLabel?: string }) {
  return (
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
                {actionsLabel}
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
    </>
  );
}
