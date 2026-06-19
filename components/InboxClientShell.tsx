"use client";

import { useState, useEffect, useRef } from "react";
import type { InboxItem } from "@/types";
import InboxItemRow from "./InboxItem";
import PatientDrawer from "./PatientDrawer";
import { useNotify } from "./AppShell";

function SummaryCards({ items }: { items: InboxItem[] }) {
  const critical = items.filter((i) => i.ground_truth?.result_status === "critical").length;
  const urgent   = items.filter((i) => i.ground_truth?.urgency === "urgent" && i.ground_truth?.result_status !== "critical").length;
  const soon     = items.filter((i) => i.ground_truth?.urgency === "soon").length;
  const routine  = items.filter((i) => i.ground_truth?.urgency === "routine").length;

  const cards = [
    {
      label: "Critical",
      value: critical,
      description: "Needs action now",
      bg: "var(--critical-bg)",
      border: "var(--critical-border)",
      valueColor: "var(--critical-text)",
    },
    {
      label: "Urgent",
      value: urgent,
      description: "Same-day response",
      bg: "var(--urgent-bg)",
      border: "var(--urgent-border)",
      valueColor: "var(--urgent-text)",
    },
    {
      label: "Review soon",
      value: soon,
      description: "Within 1–3 days",
      bg: "#eff6ff",
      border: "#93c5fd",
      valueColor: "#1d4ed8",
    },
    {
      label: "Routine",
      value: routine,
      description: "File or delegate",
      bg: "var(--surface-hover)",
      border: "var(--border)",
      valueColor: "var(--text-2)",
    },
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 24 }}>
      {cards.map((c) => (
        <div
          key={c.label}
          style={{
            background: c.bg,
            border: `1px solid ${c.border}`,
            borderRadius: 10,
            padding: "12px 14px",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--text-3)", marginBottom: 4 }}>
            {c.label}
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1, color: c.valueColor }}>
            {c.value}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 4 }}>
            {c.description}
          </div>
        </div>
      ))}
    </div>
  );
}

type Decision = "actioned" | "escalated" | "snoozed";
type UrgencyFilter = "critical" | "urgent" | "soon" | "routine";

const CHANNEL_LABEL: Record<string, string> = {
  lab_feed: "Lab feed",
  fax: "Fax",
  portal_message: "Portal message",
};

const URGENCY_LABEL: Record<UrgencyFilter, string> = {
  critical: "Critical",
  urgent: "Urgent",
  soon: "Review soon",
  routine: "Routine",
};

function itemUrgencyFilter(item: InboxItem): UrgencyFilter {
  if (item.ground_truth?.result_status === "critical") return "critical";
  return (item.ground_truth?.urgency as UrgencyFilter) ?? "routine";
}

export default function InboxClientShell({
  items,
  decisions,
}: {
  items: InboxItem[];
  decisions: Record<string, Decision>;
}) {
  const [drawerPatient, setDrawerPatient] = useState<{ uuid: string; name: string } | null>(null);
  const [resolvedMap, setResolvedMap] = useState<Record<string, Decision>>(decisions);
  const [showResolved, setShowResolved] = useState(false);
  const [query, setQuery] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter | "all">("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const notify = useNotify();
  const firedRef = useRef(false);

  function handleResolved(itemId: string, decision: Decision) {
    setResolvedMap((cur) => ({ ...cur, [itemId]: decision }));
  }

  const channelOptions = Array.from(new Set(items.map((i) => i.channel))).sort();

  const filtered = items.filter((i) => {
    if (urgencyFilter !== "all" && itemUrgencyFilter(i) !== urgencyFilter) return false;
    if (channelFilter !== "all" && i.channel !== channelFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      i.patient_name.toLowerCase().includes(q) ||
      i.sender.toLowerCase().includes(q) ||
      i.raw_text.toLowerCase().includes(q)
    );
  });

  const hasFilters = query.trim() !== "" || urgencyFilter !== "all" || channelFilter !== "all";

  // Snoozed items stay visible (deprioritized) — only actioned/escalated
  // items actually leave the active queue, same as marking a task done.
  const activeItems = filtered.filter((i) => resolvedMap[i.id] !== "actioned" && resolvedMap[i.id] !== "escalated");
  const resolvedItems = filtered.filter((i) => resolvedMap[i.id] === "actioned" || resolvedMap[i.id] === "escalated");

  // Summary cards reflect the unfiltered active queue so the overview counts
  // stay stable while the list below is narrowed by search/filters.
  const unfilteredActiveItems = items.filter((i) => resolvedMap[i.id] !== "actioned" && resolvedMap[i.id] !== "escalated");

  // Demo: simulate two new results landing live — one critical (always breaks
  // through "Don't interrupt"), one routine-urgency (held while focused).
  useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;

    const critical = items.find((i) => i.ground_truth?.result_status === "critical");
    const soon = items.find((i) => i.ground_truth?.urgency === "soon");

    const timers: ReturnType<typeof setTimeout>[] = [];
    if (soon) {
      timers.push(setTimeout(() => {
        notify({ id: `live-${soon.id}`, patientName: soon.patient_name, summary: soon.raw_text.slice(0, 80), urgency: "soon" });
      }, 6000));
    }
    if (critical) {
      timers.push(setTimeout(() => {
        notify({ id: `live-${critical.id}`, patientName: critical.patient_name, summary: critical.raw_text.slice(0, 80), urgency: "critical" });
      }, 14000));
    }
    return () => timers.forEach(clearTimeout);
  }, [items, notify]);

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--brand)" }}>
          Today · {new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}
        </div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 600, margin: "2px 0 0", letterSpacing: "-0.01em", color: "var(--text)" }}>
          Inbox
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-3)", margin: "4px 0 0" }}>
          {activeItems.length} active
          {hasFilters && ` of ${unfilteredActiveItems.length}`}
          {resolvedItems.length > 0 && ` · ${resolvedItems.length} resolved`}
          {" "}· triaged, ranked, and routed by AI
        </p>
      </div>

      <SummaryCards items={unfilteredActiveItems} />

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search patient, sender, or content…"
          style={{
            flex: "1 1 220px", minWidth: 0, padding: "7px 10px",
            border: "1px solid var(--border)", borderRadius: 6,
            fontSize: 13, color: "var(--text)", background: "var(--surface)",
          }}
        />
        <select
          value={urgencyFilter}
          onChange={(e) => setUrgencyFilter(e.target.value as UrgencyFilter | "all")}
          style={{ padding: "7px 8px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 13, background: "var(--surface)", color: "var(--text)" }}
        >
          <option value="all">All urgencies</option>
          {(Object.keys(URGENCY_LABEL) as UrgencyFilter[]).map((u) => (
            <option key={u} value={u}>{URGENCY_LABEL[u]}</option>
          ))}
        </select>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          style={{ padding: "7px 8px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 13, background: "var(--surface)", color: "var(--text)" }}
        >
          <option value="all">All sources</option>
          {channelOptions.map((c) => (
            <option key={c} value={c}>{CHANNEL_LABEL[c] ?? c.replace(/_/g, " ")}</option>
          ))}
        </select>
        {hasFilters && (
          <button
            onClick={() => { setQuery(""); setUrgencyFilter("all"); setChannelFilter("all"); }}
            style={{ fontSize: 12, fontWeight: 600, color: "var(--brand)", background: "none", border: "none", cursor: "pointer", padding: "4px 2px" }}
          >
            Clear
          </button>
        )}
      </div>

      <div>
        {activeItems.map((item) => (
          <InboxItemRow
            key={item.id}
            item={item}
            onOpenDrawer={(uuid, name) => setDrawerPatient({ uuid, name })}
            initialDecision={resolvedMap[item.id]}
            onResolved={handleResolved}
          />
        ))}
        {activeItems.length === 0 && (
          <div style={{ color: "var(--text-3)", fontSize: 13, padding: "32px 0", textAlign: "center" }}>
            {hasFilters
              ? "No inbox items match your search or filters."
              : "Inbox clear — everything's been actioned or escalated."}
          </div>
        )}
      </div>

      {resolvedItems.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <button
            onClick={() => setShowResolved((s) => !s)}
            style={{
              fontSize: 12, fontWeight: 600, color: "var(--text-3)",
              background: "none", border: "none", cursor: "pointer", padding: "4px 0",
              display: "flex", alignItems: "center", gap: 6,
            }}
          >
            {showResolved ? "▾" : "▸"} Resolved ({resolvedItems.length})
          </button>
          {showResolved && (
            <div style={{ marginTop: 8 }}>
              {resolvedItems.map((item) => (
                <InboxItemRow
                  key={item.id}
                  item={item}
                  onOpenDrawer={(uuid, name) => setDrawerPatient({ uuid, name })}
                  initialDecision={resolvedMap[item.id]}
                  onResolved={handleResolved}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {drawerPatient && (
        <PatientDrawer
          patientUuid={drawerPatient.uuid}
          patientName={drawerPatient.name}
          onClose={() => setDrawerPatient(null)}
        />
      )}
    </>
  );
}
