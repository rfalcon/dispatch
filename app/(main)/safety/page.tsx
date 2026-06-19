"use client";

import { useEffect, useState } from "react";
import type { OpenLoop } from "@/types";
import ConfidenceBadge from "@/components/ConfidenceBadge";
import { useTaskContext } from "@/components/AppShell";

const PRIORITY_DOT: Record<string, string> = {
  high:   "🔴",
  medium: "⚠",
  low:    "○",
};

const KIND_LABEL: Record<string, string> = {
  missing_followup:  "Missing follow-up",
  pending_referral:  "Pending referral",
  overdue_task:      "Overdue task",
  action_from_note:  "Action from note",
};

export default function SafetyPage() {
  const [loops, setLoops] = useState<OpenLoop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actioned, setActioned] = useState<Set<string>>(new Set());
  const { addTask } = useTaskContext();

  useEffect(() => {
    fetch("/api/safety")
      .then((r) => r.json())
      .then((data) => {
        if (data.loops) setLoops(data.loops);
        else setError(data.error ?? "Failed to load safety net");
      })
      .catch(() => setError("Network error"))
      .finally(() => setLoading(false));
  }, []);

  async function handleAction(loop: OpenLoop) {
    await addTask({
      // pending_referral loops map to an inbox item with a ready-to-send
      // referral draft — tag them "referral" so the Task card can offer
      // the actual resubmit action instead of being a dead-end note.
      source_kind: loop.kind === "pending_referral" ? "referral" : "safety",
      source_id: loop.source_ref,
      patient_id: null,
      patient_name: loop.patient_name,
      title: `Safety net: ${loop.summary.slice(0, 80)}`,
      body: loop.suggested_action,
      assignee: "MD",
      status: "open",
      confidence: "high",
    });
    setActioned((s) => new Set([...s, loop.id]));
  }

  const highPriority = loops.filter((l) => l.priority === "high");
  const rest = loops.filter((l) => l.priority !== "high");

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--brand)" }}>
          Proactive
        </div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 600, margin: "2px 0 0", letterSpacing: "-0.01em" }}>
          Safety net
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-3)", margin: "4px 0 0" }}>
          What didn't arrive — open loops, missing follow-ups, stalled referrals
        </p>
      </div>

      {loading && <div style={{ color: "var(--text-3)", fontSize: 13, padding: "24px 0" }}>Loading open loops…</div>}
      {error && <div style={{ color: "var(--critical-text)", fontSize: 13 }}>{error}</div>}

      {!loading && !error && loops.length === 0 && (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
          No open loops detected — all clear.
        </div>
      )}

      {highPriority.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--critical-text)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
            High priority
          </div>
          {highPriority.map((loop) => <LoopCard key={loop.id} loop={loop} actioned={actioned.has(loop.id)} onAction={() => handleAction(loop)} />)}
        </div>
      )}

      {rest.length > 0 && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
            Also open
          </div>
          {rest.map((loop) => <LoopCard key={loop.id} loop={loop} actioned={actioned.has(loop.id)} onAction={() => handleAction(loop)} />)}
        </div>
      )}
    </>
  );
}

function LoopCard({ loop, actioned, onAction }: { loop: OpenLoop; actioned: boolean; onAction: () => void }) {
  return (
    <div style={{
      background: "var(--surface)",
      border: `1px solid ${loop.priority === "high" ? "var(--critical-border)" : "var(--border)"}`,
      borderRadius: 8, padding: "12px 14px", marginBottom: 8,
      opacity: actioned ? 0.55 : 1,
    }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <span style={{ fontSize: 14, marginTop: 1 }}>{PRIORITY_DOT[loop.priority]}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", marginBottom: 4 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{loop.patient_name}</span>
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>
              {KIND_LABEL[loop.kind] ?? loop.kind}
            </span>
            <ConfidenceBadge confidence="high" />
          </div>
          <div style={{ fontSize: 13, color: "var(--text)", marginBottom: 4 }}>{loop.summary}</div>
          <div style={{ fontSize: 12, color: "var(--brand)", fontStyle: "italic" }}>
            → {loop.suggested_action}
          </div>
        </div>
        <div style={{ flexShrink: 0 }}>
          {actioned ? (
            <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 600 }}>✓ Queued</span>
          ) : (
            <button
              onClick={onAction}
              style={{
                background: "var(--brand)", color: "#fff",
                padding: "5px 12px", borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: "pointer",
              }}
            >
              Queue task ▸
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
