"use client";

import { useEffect, useState } from "react";
import type { Task } from "@/types";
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

export default function TasksPage() {
  const { tasks, refreshTasks } = useTaskContext();

  useEffect(() => { refreshTasks(); }, [refreshTasks]);

  const open   = tasks.filter((t) => t.status === "open");
  const done   = tasks.filter((t) => t.status === "done");
  const snoozed = tasks.filter((t) => t.status === "snoozed");

  async function updateStatus(id: string, status: "open" | "done" | "snoozed") {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await refreshTasks();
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
        </p>
      </div>

      {tasks.length === 0 && (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
          No tasks yet. Actions from the inbox and safety net will appear here.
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

function TaskCard({ task, onUpdateStatus }: { task: Task; onUpdateStatus: (id: string, status: "open" | "done" | "snoozed") => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderRadius: 8, marginBottom: 6,
      opacity: task.status === "done" ? 0.6 : 1,
    }}>
      <button
        onClick={() => setExpanded((e) => !e)}
        style={{ display: "flex", gap: 10, alignItems: "flex-start", width: "100%", padding: "12px 14px", textAlign: "left" }}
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
      </button>

      {expanded && task.body && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "10px 14px" }}>
          <pre style={{ fontSize: 12, lineHeight: 1.6, whiteSpace: "pre-wrap", fontFamily: "inherit", color: "var(--text-2)", margin: 0 }}>
            {task.body}
          </pre>
        </div>
      )}
    </div>
  );
}

