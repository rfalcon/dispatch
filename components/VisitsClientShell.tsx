"use client";

import { useState } from "react";
import type { Brief, OpenLoop, Patient, Task } from "@/types";
import BriefTopics, { openThreadCount } from "./BriefTopics";
import ConfidenceBadge from "./ConfidenceBadge";
import { useTaskContext } from "./AppShell";

export interface ScheduleEntry {
  appointmentId: string;
  visitTime: string;
  agenda: string;
  patient: Patient;
  brief: Brief | null;
  complete: boolean;
  safetyLoops: OpenLoop[];
}

const LOOP_KIND_LABEL: Record<string, string> = {
  missing_followup:  "Missing follow-up",
  pending_referral:  "Pending referral",
  overdue_task:      "Overdue task",
  action_from_note:  "Action from note",
};

export default function VisitsClientShell({ schedule, dateLabel }: { schedule: ScheduleEntry[]; dateLabel: string }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [completeMap, setCompleteMap] = useState<Record<string, boolean>>(
    () => Object.fromEntries(schedule.map((s) => [s.appointmentId, s.complete])),
  );
  const [pendingId, setPendingId] = useState<string | null>(null);
  const { tasks, addTask, refreshTasks } = useTaskContext();

  async function toggleComplete(appointmentId: string, done: boolean) {
    setPendingId(appointmentId);
    try {
      const res = await fetch("/api/visits", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, done }),
      });
      if (res.ok) {
        setCompleteMap((cur) => ({ ...cur, [appointmentId]: done }));
        await refreshTasks();
      }
    } finally {
      setPendingId(null);
    }
  }

  const upcoming = schedule.filter((s) => !completeMap[s.appointmentId]);
  const completed = schedule.filter((s) => completeMap[s.appointmentId]);

  const totalOpenThreads = upcoming.reduce((n, s) => n + openThreadCount(s.brief), 0);
  const flagged = upcoming.filter((s) => (s.brief?.also_worth_noting.length ?? 0) > 0).length;
  const withSafetyLoops = upcoming.filter((s) => s.safetyLoops.length > 0).length;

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
          {upcoming.length} upcoming
          {completed.length > 0 && ` · ${completed.length} done`}
          {totalOpenThreads > 0 && ` · ${totalOpenThreads} open thread${totalOpenThreads === 1 ? "" : "s"} to review`}
          {flagged > 0 && ` · ${flagged} flagged`}
          {withSafetyLoops > 0 && ` · ${withSafetyLoops} with safety net items`}
          {" "}· prepped from chart history before patients arrive
        </p>
      </div>

      {schedule.length === 0 && (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
          No appointments scheduled for today.
        </div>
      )}

      <div>
        {upcoming.map((entry) => (
          <VisitCard
            key={entry.appointmentId}
            entry={entry}
            expanded={expandedId === entry.appointmentId}
            onToggleExpand={() => setExpandedId(expandedId === entry.appointmentId ? null : entry.appointmentId)}
            complete={false}
            pending={pendingId === entry.appointmentId}
            onToggleComplete={(done) => toggleComplete(entry.appointmentId, done)}
            tasks={tasks}
            addTask={addTask}
          />
        ))}
        {schedule.length > 0 && upcoming.length === 0 && (
          <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
            All of today's visits are done.
          </div>
        )}
      </div>

      {completed.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
            Done ({completed.length})
          </div>
          {completed.map((entry) => (
            <VisitCard
              key={entry.appointmentId}
              entry={entry}
              expanded={expandedId === entry.appointmentId}
              onToggleExpand={() => setExpandedId(expandedId === entry.appointmentId ? null : entry.appointmentId)}
              complete={true}
              pending={pendingId === entry.appointmentId}
              onToggleComplete={(done) => toggleComplete(entry.appointmentId, done)}
              tasks={tasks}
              addTask={addTask}
            />
          ))}
        </div>
      )}
    </>
  );
}

function VisitCard({
  entry, expanded, onToggleExpand, complete, pending, onToggleComplete, tasks, addTask,
}: {
  entry: ScheduleEntry;
  expanded: boolean;
  onToggleExpand: () => void;
  complete: boolean;
  pending: boolean;
  onToggleComplete: (done: boolean) => void;
  tasks: Task[];
  addTask: (t: Omit<Task, "id" | "created_at">) => Promise<void>;
}) {
  const threads = openThreadCount(entry.brief);
  const flags = entry.brief?.also_worth_noting ?? [];
  const openSafetyLoops = entry.safetyLoops.filter(
    (l) => !tasks.some((t) => (t.source_kind === "safety" || t.source_kind === "referral") && t.source_id === l.source_ref),
  );

  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderLeft: `3px solid ${flags.length > 0 && !complete ? "var(--urgent-border)" : "var(--border-strong)"}`,
      borderRadius: 8,
      marginBottom: 6,
      opacity: complete ? 0.55 : 1,
    }}>
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleExpand}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onToggleExpand(); }}
        style={{
          display: "flex", alignItems: "flex-start", gap: 10,
          width: "100%", padding: "12px 14px", textAlign: "left", cursor: "pointer",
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
            {!complete && threads > 0 && (
              <span style={{
                fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
                padding: "1px 5px", borderRadius: 3,
                color: "var(--urgent-text)", border: "1px solid var(--urgent-border)",
                opacity: 0.85,
              }}>
                {threads} OPEN THREAD{threads === 1 ? "" : "S"}
              </span>
            )}
            {!complete && openSafetyLoops.length > 0 && (
              <span style={{
                fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
                padding: "1px 5px", borderRadius: 3,
                color: "var(--critical-text)", border: "1px solid var(--critical-border)",
                opacity: 0.85,
              }}>
                ⚑ {openSafetyLoops.length} SAFETY NET ITEM{openSafetyLoops.length === 1 ? "" : "S"}
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2, fontStyle: "italic" }}>
            "{entry.agenda}"
          </div>
          {!complete && flags.length > 0 && (
            <div style={{ fontSize: 12, color: "var(--urgent-text)", marginTop: 4 }}>
              ⚠ {flags[0]}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
          {complete ? (
            <span
              role="button"
              onClick={(e) => { e.stopPropagation(); onToggleComplete(false); }}
              style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 600, cursor: "pointer", padding: "3px 8px", border: "1px solid var(--border)", borderRadius: 4 }}
            >
              ✓ Done — reopen
            </span>
          ) : (
            <span
              role="button"
              onClick={(e) => { e.stopPropagation(); onToggleComplete(true); }}
              style={{
                fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 4,
                cursor: pending ? "default" : "pointer", opacity: pending ? 0.6 : 1,
                background: "var(--brand)", color: "#fff",
              }}
            >
              {pending ? "Saving…" : "Mark visit done"}
            </span>
          )}
          <span style={{ fontSize: 12, color: "var(--text-3)" }}>
            {expanded ? "▾" : "▸"}
          </span>
        </div>
      </div>

      {expanded && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "14px" }}>
          {entry.safetyLoops.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--critical-text)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
                Safety net — open loops for this patient
              </div>
              {entry.safetyLoops.map((loop) => {
                const queued = tasks.some((t) => (t.source_kind === "safety" || t.source_kind === "referral") && t.source_id === loop.source_ref);
                return (
                  <div key={loop.id} style={{
                    background: "var(--surface)", border: "1px solid var(--critical-border)",
                    borderRadius: 8, padding: "10px 12px", marginBottom: 6,
                  }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", marginBottom: 3 }}>
                          {LOOP_KIND_LABEL[loop.kind] ?? loop.kind}
                        </div>
                        <div style={{ fontSize: 13, color: "var(--text)", marginBottom: 4 }}>{loop.summary}</div>
                        <div style={{ fontSize: 12, color: "var(--brand)", fontStyle: "italic" }}>→ {loop.suggested_action}</div>
                      </div>
                      <div style={{ flexShrink: 0 }}>
                        {queued ? (
                          <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 600 }}>✓ Queued</span>
                        ) : (
                          <button
                            onClick={() => addTask({
                              source_kind: loop.kind === "pending_referral" ? "referral" : "safety",
                              source_id: loop.source_ref,
                              patient_id: entry.patient.id || null,
                              patient_name: entry.patient.name,
                              title: `Safety net: ${loop.summary.slice(0, 80)}`,
                              body: loop.suggested_action,
                              assignee: "MD",
                              status: "open",
                              confidence: "high",
                            })}
                            style={{
                              background: "var(--critical-text)", color: "#fff",
                              padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                            }}
                          >
                            Queue task ▸
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {entry.brief ? (
            <>
              <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 10 }}>
                Stays open during the encounter — point-of-care guidance below, not just a pre-visit checklist.
              </div>
              <BriefTopics brief={entry.brief} actionsLabel="Point-of-care guidance" />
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
}
