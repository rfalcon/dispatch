"use client";

import { useState } from "react";
import type { InboxItem, TriageResult, TriageState, TaskAssignee } from "@/types";
import ConfidenceBadge from "./ConfidenceBadge";
import { useTaskContext } from "./AppShell";

const URGENCY_DOT: Record<string, { color: string; label: string }> = {
  urgent:  { color: "var(--critical-text)", label: "🔴" },
  soon:    { color: "var(--urgent-text)",   label: "⚠" },
  routine: { color: "var(--text-3)",        label: "○" },
};

type UrgencyLevel = "critical" | "urgent" | "soon" | "routine";
const LEVEL_LABEL: Record<UrgencyLevel, string> = {
  critical: "Critical", urgent: "Urgent", soon: "Review soon", routine: "Routine",
};
function levelOf(t: { result_status: string; urgency: string }): UrgencyLevel {
  return t.result_status === "critical" ? "critical" : (t.urgency as UrgencyLevel);
}

// Each disposition maps to a distinct action — different verb, different
// default assignee, different task shape — instead of every non-special-cased
// disposition collapsing into the same generic "Approve & file".
function dispositionLabel(disposition: string, isCritical: boolean): string {
  switch (disposition) {
    case "escalate":          return isCritical ? "Call patient now ▸" : "Escalate to MD review ▸";
    case "recall_patient":    return "Book call ▸";
    case "draft_message":     return "Send message ▸";
    case "create_task":       return "Create task ▸";
    case "forward":           return "Forward ▸";
    case "draft_referral":    return "Draft referral ▸";
    case "fill_form":         return "Fill form ▸";
    case "resubmit_referral": return "Resubmit referral ▸";
    case "file":              return "File ▸";
    default:                  return "Approve & file ▸";
  }
}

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
  const [forwardTo, setForwardTo] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const [overrideLevel, setOverrideLevel] = useState<UrgencyLevel>("routine");
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideSaving, setOverrideSaving] = useState(false);
  const [overrideError, setOverrideError] = useState("");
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

  async function handleAction(
    decision: "actioned" | "escalated" | "snoozed",
    overrides?: { assignee?: TaskAssignee; title?: string },
  ) {
    if (!triage) return;

    const title = overrides?.title ?? (decision === "escalated"
      ? `Escalate: ${triage.one_line_summary}`
      : `Action: ${triage.one_line_summary}`);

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
        assignee: overrides?.assignee ?? "MD",
        confidence: triage.confidence,
        sourceKind: "triage",
        patientUuid: item.patient_uuid ?? null,
      }),
    });

    setTriageState(decision);
    onResolved?.(item.id, decision);
    await refreshTasks();
  }

  // File has nothing to act on — resolve the item without creating a task,
  // same as form-fill/referral-resubmit but with no task at all.
  async function handleFile() {
    await recordResolution("actioned");
  }

  // Dispatches to the right action for the item's disposition. Each branch
  // gives the resulting task a distinct verb and default assignee so the
  // Tasks queue stops looking like one generic "approve & file" bucket.
  async function runDispositionAction(disposition: string) {
    if (!triage) return;
    switch (disposition) {
      case "fill_form":
        return handleFillForm();
      case "resubmit_referral":
        return handleResubmitReferral();
      case "file":
        return handleFile();
      case "escalate": {
        const critical = triage.result_status === "critical";
        return handleAction("escalated", {
          assignee: "MD",
          title: `${critical ? "Call patient" : "Escalate"}: ${triage.one_line_summary}`,
        });
      }
      case "recall_patient":
        return handleAction("actioned", { assignee: "MOA", title: `Book call: ${triage.one_line_summary}` });
      case "draft_message":
        return handleAction("actioned", { assignee: "MOA", title: `Send message: ${triage.one_line_summary}` });
      case "create_task":
        return handleAction("actioned", { assignee: "nurse", title: `Follow up: ${triage.one_line_summary}` });
      case "draft_referral":
        return handleAction("actioned", { assignee: "MD", title: `Draft referral: ${triage.one_line_summary}` });
      case "forward":
        return handleAction("actioned", {
          assignee: "MD",
          title: `Forward${forwardTo.trim() ? ` to ${forwardTo.trim()}` : ""}: ${triage.one_line_summary}`,
        });
      default:
        return handleAction("actioned", { assignee: "MD", title: `Action: ${triage.one_line_summary}` });
    }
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

  async function handleOverrideSave() {
    if (!triage) return;
    if (!overrideReason.trim()) { setOverrideError("Add a reason for the change — it's logged to the audit trail."); return; }
    setOverrideSaving(true);
    setOverrideError("");
    try {
      const res = await fetch("/api/triage/override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          triageResultId: triage.id,
          itemId: item.id,
          patientName: item.patient_name,
          patientUuid: item.patient_uuid ?? null,
          level: overrideLevel,
          reason: overrideReason.trim(),
        }),
      });
      const data = await res.json();
      if (data.result) {
        setTriage(data.result);
        setShowOverride(false);
        setOverrideReason("");
        await refreshTasks();
      } else {
        setOverrideError(data.error ?? "Failed to save override");
      }
    } catch {
      setOverrideError("Network error");
    } finally {
      setOverrideSaving(false);
    }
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
          {triage && !isDone && (
            <span
              role="button"
              onClick={async (e) => {
                e.stopPropagation();
                // Forward needs a recipient first — expand instead of firing.
                if (triage.disposition === "forward") { setExpanded(true); return; }
                await runDispositionAction(triage.disposition);
              }}
              style={{
                fontSize: 11, fontWeight: 700,
                padding: "3px 10px", borderRadius: 4, cursor: "pointer",
                background: isCritical ? "var(--critical-text)" : "var(--brand)",
                color: "#fff",
              }}
            >
              {dispositionLabel(triage.disposition, triage.result_status === "critical")}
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
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}>
            <ConfidenceBadge confidence={triage.confidence} ruleEngaged={triage.rule_engaged} />
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>
              {triage.type.replace("_", " ")} · {triage.result_status}
            </span>
            {triage.reason_flagged && (
              <span style={{ fontSize: 11, color: "var(--text-2)", fontStyle: "italic" }}>
                {triage.reason_flagged}
              </span>
            )}
            {!isDone && (
              <button
                onClick={() => { if (!showOverride) setOverrideLevel(levelOf(triage)); setShowOverride((s) => !s); }}
                style={{
                  marginLeft: "auto", fontSize: 11, color: "var(--text-3)",
                  background: "none", border: "1px solid var(--border)",
                  borderRadius: 4, padding: "2px 8px", cursor: "pointer",
                }}
              >
                {showOverride ? "Cancel" : "Override urgency ▾"}
              </button>
            )}
          </div>

          {showOverride && (
            <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "10px 12px", marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
                Override urgency — currently {LEVEL_LABEL[levelOf(triage)]}
              </div>
              <select
                value={overrideLevel}
                onChange={(e) => setOverrideLevel(e.target.value as UrgencyLevel)}
                style={{ padding: "5px 8px", border: "1px solid var(--border)", borderRadius: 4, fontSize: 12, color: "var(--text)", background: "var(--surface)" }}
              >
                {(Object.keys(LEVEL_LABEL) as UrgencyLevel[]).map((l) => (
                  <option key={l} value={l}>{LEVEL_LABEL[l]}</option>
                ))}
              </select>
              <textarea
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Why? e.g. &quot;Patient already aware, follow-up booked&quot; — required, logged to the audit trail."
                rows={2}
                style={{
                  width: "100%", marginTop: 8, padding: "6px 8px",
                  border: "1px solid var(--border)", borderRadius: 4,
                  fontSize: 12, fontFamily: "inherit", resize: "vertical", color: "var(--text)",
                  background: "var(--surface)",
                }}
              />
              {overrideError && <div style={{ color: "var(--critical-text)", fontSize: 11, marginTop: 4 }}>{overrideError}</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button onClick={handleOverrideSave} disabled={overrideSaving} style={{ ...btnStyle("primary"), padding: "4px 10px", fontSize: 12 }}>
                  {overrideSaving ? "Saving…" : "Save override"}
                </button>
                <button onClick={() => setShowOverride(false)} style={{ ...btnStyle("ghost"), padding: "4px 10px", fontSize: 12 }}>
                  Cancel
                </button>
              </div>
            </div>
          )}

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

          {/* Forward needs a recipient before it can fire */}
          {!isDone && triage.disposition === "forward" && (
            <input
              type="text"
              value={forwardTo}
              onChange={(e) => setForwardTo(e.target.value)}
              placeholder="Forward to (e.g. Dr. Singh, ENT)…"
              style={{
                width: "100%", marginTop: 10, padding: "7px 10px",
                border: "1px solid var(--border)", borderRadius: 6,
                fontSize: 13, color: "var(--text)", background: "var(--bg)",
              }}
            />
          )}

          {/* Action buttons */}
          {!isDone && (
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button
                onClick={() => runDispositionAction(triage.disposition)}
                disabled={triage.disposition === "forward" && !forwardTo.trim()}
                style={{
                  ...btnStyle(triage.disposition === "escalate" ? "critical" : "primary"),
                  opacity: triage.disposition === "forward" && !forwardTo.trim() ? 0.5 : 1,
                  cursor: triage.disposition === "forward" && !forwardTo.trim() ? "default" : "pointer",
                }}
              >
                {dispositionLabel(triage.disposition, triage.result_status === "critical")}
              </button>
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
