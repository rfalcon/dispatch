"use client";

import { useEffect, useMemo, useState } from "react";
import type { Task, TaskSourceKind, TaskAssignee } from "@/types";
import ConfidenceBadge from "@/components/ConfidenceBadge";
import { useTaskContext } from "@/components/AppShell";

const KIND_LABEL: Record<string, string> = {
  triage:   "Triage",
  form:     "Form",
  referral: "Referral",
  safety:   "Safety net",
  consult:  "Consult",
};

const ASSIGNEE_COLOR: Record<string, string> = {
  MD:    "#1a6b5a",
  nurse: "#6d28d9",
  MOA:   "#b45309",
};

const KIND_OPTIONS: TaskSourceKind[] = ["triage", "form", "referral", "safety", "consult"];
const ASSIGNEE_OPTIONS: TaskAssignee[] = ["MD", "nurse", "MOA"];

export default function TasksPage() {
  const { tasks, refreshTasks } = useTaskContext();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<TaskSourceKind | "all">("all");
  const [assigneeFilter, setAssigneeFilter] = useState<TaskAssignee | "all">("all");

  useEffect(() => { refreshTasks(); }, [refreshTasks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (kindFilter !== "all" && t.source_kind !== kindFilter) return false;
      if (assigneeFilter !== "all" && t.assignee !== assigneeFilter) return false;
      if (!q) return true;
      return (
        t.patient_name.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        (t.body ?? "").toLowerCase().includes(q)
      );
    });
  }, [tasks, query, kindFilter, assigneeFilter]);

  const open    = filtered.filter((t) => t.status === "open");
  const done    = filtered.filter((t) => t.status === "done");
  const snoozed = filtered.filter((t) => t.status === "snoozed");

  const hasFilters = query.trim() !== "" || kindFilter !== "all" || assigneeFilter !== "all";

  async function updateStatus(id: string, status: "open" | "done" | "snoozed", body?: string) {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, ...(body !== undefined ? { body } : {}) }),
    });
    await refreshTasks();
  }

  function clearFilters() {
    setQuery("");
    setKindFilter("all");
    setAssigneeFilter("all");
  }

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--brand)" }}>
          Audit trail
        </div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 600, margin: "2px 0 0", letterSpacing: "-0.01em" }}>
          Task queue
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-3)", margin: "4px 0 0" }}>
          Every action creates an auditable, editable task — {open.length} open
          {hasFilters && ` of ${tasks.filter((t) => t.status === "open").length}`}
        </p>
      </div>

      {/* Search + filters */}
      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search patient, title, or notes…"
          style={{
            flex: "1 1 220px", minWidth: 0, padding: "7px 10px",
            border: "1px solid var(--border)", borderRadius: 6,
            fontSize: 13, color: "var(--text)", background: "var(--surface)",
          }}
        />
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as TaskSourceKind | "all")}
          style={{ padding: "7px 8px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 13, background: "var(--surface)", color: "var(--text)" }}
        >
          <option value="all">All kinds</option>
          {KIND_OPTIONS.map((k) => (
            <option key={k} value={k}>{KIND_LABEL[k]}</option>
          ))}
        </select>
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value as TaskAssignee | "all")}
          style={{ padding: "7px 8px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 13, background: "var(--surface)", color: "var(--text)" }}
        >
          <option value="all">All assignees</option>
          {ASSIGNEE_OPTIONS.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        {hasFilters && (
          <button
            onClick={clearFilters}
            style={{ fontSize: 12, fontWeight: 600, color: "var(--brand)", background: "none", border: "none", cursor: "pointer", padding: "4px 2px" }}
          >
            Clear
          </button>
        )}
      </div>

      {tasks.length === 0 && (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
          No tasks yet. Actions from the inbox and safety net will appear here.
        </div>
      )}

      {tasks.length > 0 && filtered.length === 0 && (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
          No tasks match your search or filters.
        </div>
      )}

      {open.length > 0 && (
        <section style={{ marginBottom: 24 }}>
          <SectionHeader label="Open" count={open.length} />
          {open.map((t) => <TaskCard key={t.id} task={t} onUpdateStatus={updateStatus} />)}
        </section>
      )}

      {snoozed.length > 0 && (
        <section style={{ marginBottom: 24 }}>
          <SectionHeader label="Snoozed" count={snoozed.length} />
          {snoozed.map((t) => <TaskCard key={t.id} task={t} onUpdateStatus={updateStatus} />)}
        </section>
      )}

      {done.length > 0 && (
        <section>
          <SectionHeader label="Done" count={done.length} />
          {done.map((t) => <TaskCard key={t.id} task={t} onUpdateStatus={updateStatus} />)}
        </section>
      )}
    </>
  );
}

function SectionHeader({ label, count }: { label: string; count: number }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8, display: "flex", gap: 6, alignItems: "center" }}>
      {label}
      <span style={{ background: "var(--border)", borderRadius: 10, padding: "0 6px", fontSize: 10 }}>{count}</span>
    </div>
  );
}

function TaskCard({ task, onUpdateStatus }: { task: Task; onUpdateStatus: (id: string, status: "open" | "done" | "snoozed", body?: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [referralError, setReferralError] = useState("");
  const [resubmitting, setResubmitting] = useState(false);

  async function handleResubmitReferral(e: React.MouseEvent) {
    e.stopPropagation();
    if (!task.source_id || resubmitting) return;
    setResubmitting(true);
    setReferralError("");
    try {
      const res = await fetch("/api/referral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: task.source_id }),
      });
      const data = await res.json();
      if (data.result) {
        // Write the draft into the task's own body — marking the task done
        // re-sorts it into a different section, which unmounts/remounts
        // this component, so anything held in local state would vanish.
        const body = [
          `Resubmitted → ${data.result.clinic ?? ""}`,
          data.result.addressed_gaps?.length ? `Addressed: ${data.result.addressed_gaps.join(" · ")}` : "",
          "",
          data.result.referral_text ?? "",
        ].filter(Boolean).join("\n");
        setExpanded(true);
        onUpdateStatus(task.id, "done", body);
      } else {
        setReferralError(data.error ?? "Failed to resubmit referral");
      }
    } catch {
      setReferralError("Network error");
    } finally {
      setResubmitting(false);
    }
  }

  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderRadius: 8, marginBottom: 6,
      opacity: task.status === "done" ? 0.6 : 1,
    }}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((e) => !e)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setExpanded((v) => !v); }}
        style={{ display: "flex", gap: 10, alignItems: "flex-start", width: "100%", padding: "12px 14px", textAlign: "left", cursor: "pointer" }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", marginBottom: 3 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{task.patient_name}</span>
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>
              {new Date(task.created_at).toLocaleDateString("en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <div style={{ fontSize: 13, color: "var(--text)", marginBottom: 4 }}>{task.title}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 3, background: "var(--brand-light)", color: "var(--brand)", fontWeight: 600 }}>
              {KIND_LABEL[task.source_kind] ?? task.source_kind}
            </span>
            <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 3, background: "var(--bg)", color: ASSIGNEE_COLOR[task.assignee] ?? "var(--text-2)", fontWeight: 700, border: "1px solid var(--border)" }}>
              → {task.assignee}
            </span>
            <ConfidenceBadge confidence={task.confidence} />
          </div>
        </div>

        <div style={{ flexShrink: 0, display: "flex", gap: 6, alignItems: "center" }}>
          {task.status === "open" && (
            <>
              {task.source_kind === "referral" && (
                <button
                  onClick={handleResubmitReferral}
                  disabled={resubmitting}
                  style={{
                    fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 4,
                    background: "var(--brand)", color: "#fff",
                    cursor: resubmitting ? "default" : "pointer", opacity: resubmitting ? 0.6 : 1,
                  }}
                >
                  {resubmitting ? "Resubmitting…" : "Resubmit referral ▸"}
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); onUpdateStatus(task.id, "done"); }}
                style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 4, background: "var(--brand)", color: "#fff", cursor: "pointer" }}
              >
                ✓ Done
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onUpdateStatus(task.id, "snoozed"); }}
                style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, background: "var(--bg)", color: "var(--text-3)", border: "1px solid var(--border)", cursor: "pointer" }}
              >
                ⏸
              </button>
            </>
          )}
          {task.status === "snoozed" && (
            <button
              onClick={(e) => { e.stopPropagation(); onUpdateStatus(task.id, "open"); }}
              style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, background: "var(--bg)", color: "var(--text-2)", border: "1px solid var(--border)", cursor: "pointer" }}
            >
              ↩ Reopen
            </button>
          )}
        </div>
      </div>

      {expanded && task.body && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "10px 14px" }}>
          <pre style={{ fontSize: 12, lineHeight: 1.6, whiteSpace: "pre-wrap", fontFamily: "inherit", color: "var(--text-2)", margin: 0 }}>
            {task.body}
          </pre>
        </div>
      )}

      {referralError && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "10px 14px", color: "var(--critical-text)", fontSize: 12 }}>
          {referralError}
        </div>
      )}
    </div>
  );
}

