"use client";

import { useState } from "react";
import type { InboxItem, TriageResult, TriageState } from "@/types";
import ConfidenceBadge from "./ConfidenceBadge";
import { useTaskContext } from "./AppShell";

const URGENCY_DOT: Record<string, { color: string; label: string }> = {
  urgent:  { color: "var(--critical-text)", label: "🔴" },
  soon:    { color: "var(--urgent-text)",   label: "⚠" },
  routine: { color: "var(--text-3)",        label: "○" },
};

const DISPOSITION_ACTION: Record<string, { label: string; kind: "primary" | "form" | "referral" | "refer" }> = {
  escalate:           { label: "Escalate ▸", kind: "primary" },
  fill_form:          { label: "Fill form ▸", kind: "form" },
  resubmit_referral:  { label: "Resubmit ▸", kind: "referral" },
  draft_referral:     { label: "Refer ▸", kind: "refer" },
  recall_patient:     { label: "Recall patient ▸", kind: "primary" },
  draft_message:      { label: "Send message ▸", kind: "primary" },
  create_task:        { label: "Create task ▸", kind: "primary" },
  forward:            { label: "Forward ▸", kind: "primary" },
  file:               { label: "File ▸", kind: "primary" },
};

export default function InboxItemRow({
  item,
  onOpenDrawer,
  initialDecision,
  onResolved,
}: {
  item: InboxItem;
  onOpenDrawer: (patientUuid: string, patientName: string) => void;
  initialDecision?: "actioned" | "escalated" | "snoozed";
  onResolved?: (itemId: string, decision: "actioned" | "escalated" | "snoozed") => void;
}) {
  const [triageState, setTriageState] = useState<TriageState>(initialDecision ?? "untriaged");
  const [triage, setTriage] = useState<TriageResult | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [formResult, setFormResult] = useState<Record<string, unknown> | null>(null);
  const [referralResult, setReferralResult] = useState<Record<string, unknown> | null>(null);
  const [actionEdit, setActionEdit] = useState("");
  const [triageError, setTriageError] = useState("");
  const { addTask, refreshTasks } = useTaskContext();

  async function loadTriage() {
    if (triageState !== "untriaged") { setExpanded((e) => !e); return; }
    setTriageState("triaging");
    setTriageError("");
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id }),
      });
      const data = await res.json();
      if (data.result) {
        setTriage(data.result);
        setActionEdit(data.result.draft_action);
        setTriageState("triaged");
        setExpanded(true);
      } else {
        setTriageError(data.error ?? "Failed to triage item");
        setTriageState("untriaged");
      }
    } catch {
      setTriageError("Network error");
      setTriageState("untriaged");
    }
  }

  async function handleAction(decision: "actioned" | "escalated" | "snoozed") {
    if (!triage) return;

    const title = decision === "escalated"
      ? `Escalate: ${triage.one_line_summary}`
      : `Action: ${triage.one_line_summary}`;

    await fetch("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId: item.id,
        triageResultId: triage.id,
        decision,
        patientName: item.patient_name,
        title,
        body: actionEdit,
        assignee: "MD",
        confidence: triage.confidence,
        sourceKind: "triage",
        patientUuid: item.patient_uuid ?? null,
      }),
    });

    setTriageState(decision);
    onResolved?.(item.id, decision);
    await refreshTasks();
  }

  async function recordResolution(decision: "actioned" | "escalated" | "snoozed") {
    if (!triage) return;
    await fetch("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId: item.id,
        triageResultId: triage.id,
        decision,
        patientName: item.patient_name,
        skipTask: true,
      }),
    });
    setTriageState(decision);
    onResolved?.(item.id, decision);
  }

  async function handleFillForm() {
    if (formResult) return;
    const res = await fetch("/api/form", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id }),
    });
    const data = await res.json();
    if (data.result) {
      setFormResult(data.result);
      await addTask({
        source_kind: "form",
        source_id: item.id,
        patient_id: item.patient_uuid ?? null,
        patient_name: item.patient_name,
        title: `Fill form: ${data.result.form_name ?? "Insurance form"} — ${item.patient_name}`,
        body: `${(data.result.fields_json as { label: string; value: string; flagged: boolean }[])?.filter((f) => f.flagged).length ?? 0} fields need physician review`,
        assignee: "MD",
        status: "open",
        confidence: data.result.confidence ?? "medium",
      });
      await recordResolution("actioned");
    }
  }

  async function handleResubmitReferral() {
    if (referralResult) return;
    const res = await fetch("/api/referral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id }),
    });
    const data = await res.json();
    if (data.result) {
      setReferralResult(data.result);
      await addTask({
        source_kind: "referral",
        source_id: item.id,
        patient_id: item.patient_uuid ?? null,
        patient_name: item.patient_name,
        title: `Resubmitted referral: ${item.patient_name} → ${data.result.clinic}`,
        body: data.result.referral_text ?? "",
        assignee: "MOA",
        status: "open",
        confidence: data.result.confidence ?? "high",
      });
      await recordResolution("actioned");
    }
  }

  // Use ground_truth for immediate display before triage loads
  const preUrgency = item.ground_truth?.urgency ?? "routine";
  const preIsCritical = item.ground_truth?.result_status === "critical";
  const urgency = triage?.urgency ?? preUrgency;
  const isCritical = triage ? triage.result_status === "critical" : preIsCritical;
  const dot = URGENCY_DOT[urgency] ?? URGENCY_DOT.routine;

  const accentColor =
    isCritical       ? "var(--critical-text)" :
    urgency === "urgent" ? "#b45309" :
    urgency === "soon"   ? "#ca8a04" :
                           "var(--border-strong)";

  const isDone = ["actioned","escalated","snoozed"].includes(triageState);

  const URGENCY_LABEL: Record<string, string> = {
    urgent:  isCritical ? "CRITICAL" : "URGENT",
    soon:    "REVIEW SOON",
    routine: "ROUTINE",
  };

  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderLeft: `3px solid ${accentColor}`,
      borderRadius: 8,
      marginBottom: 6,
      opacity: isDone ? 0.5 : 1,
      transition: "opacity 0.2s",
    }}>
      {/* Row header */}
      <button
        onClick={loadTriage}
        style={{
          display: "flex", alignItems: "flex-start", gap: 10,
          width: "100%", padding: "12px 14px", textAlign: "left",
          background: isCritical ? "var(--critical-bg)" : "transparent",
          borderRadius: expanded ? "8px 8px 0 0" : 8,
        }}
      >
        <span style={{ fontSize: 14, marginTop: 1, minWidth: 18 }}>{dot.label}</span>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>{item.patient_name}</span>
            <span style={{ color: "var(--text-3)", fontSize: 12 }}>
              {new Date(item.received).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
              {" · "}{item.channel.replace("_", " ")}
            </span>
            <span style={{
              fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
              padding: "1px 5px", borderRadius: 3,
              color: accentColor,
              border: `1px solid ${accentColor}`,
              opacity: 0.85,
            }}>
              {URGENCY_LABEL[urgency] ?? "ROUTINE"}
            </span>
          </div>
          {triage ? (
            <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}>
              {triage.one_line_summary}
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
              {item.raw_text.slice(0, 80)}…
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
          {/* Patient drawer opener */}
          {item.patient_uuid && (
            <span
              role="button"
              onClick={(e) => { e.stopPropagation(); onOpenDrawer(item.patient_uuid!, item.patient_name); }}
              style={{
                fontSize: 11, color: "var(--brand)", fontWeight: 600,
                padding: "2px 8px", border: "1px solid var(--brand)",
                borderRadius: 4, cursor: "pointer",
              }}
              title="Open patient context"
            >
              Context ▸
            </span>
          )}

          {/* Quick action chip */}
          {triage && !isDone && DISPOSITION_ACTION[triage.disposition] && (
            <span
              role="button"
              onClick={async (e) => {
                e.stopPropagation();
                const disp = triage.disposition;
                if (disp === "fill_form") await handleFillForm();
                else if (disp === "resubmit_referral") await handleResubmitReferral();
                else await handleAction(disp === "escalate" ? "escalated" : "actioned");
              }}
              style={{
                fontSize: 11, fontWeight: 700,
                padding: "3px 10px", borderRadius: 4, cursor: "pointer",
                background: isCritical ? "var(--critical-text)" : "var(--brand)",
                color: "#fff",
              }}
            >
              {DISPOSITION_ACTION[triage.disposition].label}
            </span>
          )}

          {isDone && (
            <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 600 }}>
              {triageState === "escalated" ? "↑ Escalated" : triageState === "snoozed" ? "⏸ Snoozed" : "✓ Filed"}
            </span>
          )}

          {triageState === "triaging" && (
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>Triaging…</span>
          )}

          {triageError && triageState === "untriaged" && (
            <span style={{ fontSize: 11, color: "var(--critical-text)" }} title={triageError}>
              ⚠ Failed — tap to retry
            </span>
          )}
        </div>
      </button>

      {/* Expanded detail */}
      {expanded && triage && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "14px" }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            <ConfidenceBadge confidence={triage.confidence} ruleEngaged={triage.rule_engaged} />
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>
              {triage.type.replace("_", " ")} · {triage.result_status}
            </span>
            {triage.reason_flagged && (
              <span style={{ fontSize: 11, color: "var(--text-2)", fontStyle: "italic" }}>
                {triage.reason_flagged}
              </span>
            )}
          </div>

          {/* Draft action — editable */}
          <label style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Proposed action
          </label>
          <textarea
            value={actionEdit}
            onChange={(e) => setActionEdit(e.target.value)}
            rows={4}
            style={{
              width: "100%", marginTop: 4, padding: "8px 10px",
              border: "1px solid var(--border)", borderRadius: 6,
              fontSize: 13, lineHeight: 1.5, resize: "vertical",
              fontFamily: "inherit", color: "var(--text)",
              background: "var(--bg)",
            }}
          />

          {/* Form fill result */}
          {formResult && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--brand)", marginBottom: 6 }}>
                Form: {String(formResult.form_name)}
              </div>
              {((formResult.fields_json ?? formResult.fields) as Array<{ label: string; value: string; source: string; flagged: boolean }>)?.map((f, i) => (
                <div key={i} style={{
                  padding: "6px 8px", borderRadius: 4, marginBottom: 4,
                  background: f.flagged ? "var(--urgent-bg)" : "var(--bg)",
                  border: `1px solid ${f.flagged ? "var(--urgent-border)" : "var(--border)"}`,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{f.label}</span>
                    {f.flagged && <span style={{ fontSize: 10, color: "var(--urgent-text)", fontWeight: 700 }}>NEEDS REVIEW</span>}
                  </div>
                  <div style={{ fontSize: 13, color: f.value ? "var(--text)" : "var(--text-3)", fontStyle: f.value ? "normal" : "italic" }}>
                    {f.value || "— not in chart —"}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>
                    Source: {f.source}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Referral result */}
          {referralResult && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--brand)", marginBottom: 4 }}>
                Resubmit → {String(referralResult.clinic)}
              </div>
              <div style={{ fontSize: 12, color: "var(--brand)", marginBottom: 8 }}>
                Addressed: {(referralResult.addressed_gaps as string[])?.join(" · ")}
              </div>
              <pre style={{
                fontSize: 12, lineHeight: 1.6, background: "var(--bg)",
                border: "1px solid var(--border)", borderRadius: 6,
                padding: "10px", whiteSpace: "pre-wrap", fontFamily: "inherit",
                color: "var(--text)",
              }}>
                {String(referralResult.referral_text)}
              </pre>
            </div>
          )}

          {/* Action buttons */}
          {!isDone && (
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              {triage.disposition === "escalate" ? (
                <button onClick={() => handleAction("escalated")} style={btnStyle("critical")}>
                  ↑ Escalate
                </button>
              ) : triage.disposition === "fill_form" ? (
                <button onClick={handleFillForm} style={btnStyle("primary")}>
                  Fill form ▸
                </button>
              ) : triage.disposition === "resubmit_referral" ? (
                <button onClick={handleResubmitReferral} style={btnStyle("primary")}>
                  Resubmit referral ▸
                </button>
              ) : (
                <button onClick={() => handleAction("actioned")} style={btnStyle("primary")}>
                  ✓ Approve & file
                </button>
              )}
              <button onClick={() => handleAction("snoozed")} style={btnStyle("ghost")}>
                ⏸ Snooze
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function btnStyle(variant: "primary" | "critical" | "ghost") {
  const base: React.CSSProperties = {
    padding: "6px 14px", borderRadius: 6, fontSize: 13, fontWeight: 600,
    cursor: "pointer", border: "none",
  };
  if (variant === "primary") return { ...base, background: "var(--brand)", color: "#fff" };
  if (variant === "critical") return { ...base, background: "var(--critical-text)", color: "#fff" };
  return { ...base, background: "var(--bg)", color: "var(--text-2)", border: "1px solid var(--border)" };
}
