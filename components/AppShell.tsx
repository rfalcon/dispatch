"use client";

import { useState, useEffect, useCallback, useRef, createContext, useContext } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Task } from "@/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

// ── Task context shared across the shell ─────────────────────────────────────

interface TaskCtx {
  tasks: Task[];
  openCount: number;
  addTask: (t: Omit<Task, "id" | "created_at">) => Promise<void>;
  refreshTasks: () => Promise<void>;
}

export const TaskContext = createContext<TaskCtx>({
  tasks: [], openCount: 0,
  addTask: async () => {},
  refreshTasks: async () => {},
});

export function useTaskContext() { return useContext(TaskContext); }

// ── Interrupt control ────────────────────────────────────────────────────────
// "Don't interrupt" governs how/when the AI surfaces NEW alerts as they
// arrive — not what's visible in a list the clinician opened on their own.
// Critical findings always break through; everything else queues silently
// until focus mode ends, then surfaces as a held digest.

export interface LiveAlert {
  id: string;
  patientName: string;
  summary: string;
  urgency: "critical" | "urgent" | "soon" | "routine";
}

interface NotifyCtx {
  notify: (alert: LiveAlert) => void;
}

export const NotificationContext = createContext<NotifyCtx>({ notify: () => {} });
export function useNotify() { return useContext(NotificationContext).notify; }

// ─────────────────────────────────────────────────────────────────────────────

interface Profile {
  id: string;
  full_name: string | null;
  role: "admin" | "clinician";
  email: string | null;
  clinic_id: string | null;
  clinic_name: string | null;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [noInterrupt, setNoInterrupt] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [toasts, setToasts] = useState<LiveAlert[]>([]);
  const [heldQueue, setHeldQueue] = useState<LiveAlert[]>([]);
  const [showHeld, setShowHeld] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleResetDemo() {
    if (!window.confirm("Reset the demo? This clears all triage actions, filed tasks, and form/referral results so the inbox looks fresh again. Patient records and seed data are untouched.")) {
      return;
    }
    setResetting(true);
    try {
      await fetch("/api/reset-demo", { method: "POST" });
      router.refresh();
      window.location.reload();
    } finally {
      setResetting(false);
    }
  }

  useEffect(() => {
    // Ensure profile row exists, then fetch it
    fetch("/api/me", { method: "POST" })
      .then((r) => r.json())
      .then(({ profile }) => setProfile(profile ?? null))
      .catch(() => {});
  }, []);

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const refreshTasks = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks");
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks ?? []);
      }
    } catch {}
  }, []);

  useEffect(() => { refreshTasks(); }, [refreshTasks]);

  const addTask = useCallback(async (t: Omit<Task, "id" | "created_at">) => {
    try {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(t),
      });
      await refreshTasks();
    } catch {}
  }, [refreshTasks]);

  const dismissToast = useCallback((id: string) => {
    setToasts((cur) => cur.filter((t) => t.id !== id));
  }, []);

  // notify() must have a stable identity — callers schedule it inside
  // setTimeout closures, and a changing identity (e.g. re-created every time
  // noInterrupt toggles) would retrigger their effects and cancel those timers
  // before they fire. Read the live value via a ref instead of a dependency.
  const noInterruptRef = useRef(noInterrupt);
  useEffect(() => { noInterruptRef.current = noInterrupt; }, [noInterrupt]);

  const notify = useCallback((alert: LiveAlert) => {
    // Critical findings always break through, even in focus mode —
    // a potassium of 6.8 doesn't wait for the clinician's "later".
    if (noInterruptRef.current && alert.urgency !== "critical") {
      setHeldQueue((cur) => [...cur, alert]);
      return;
    }
    setToasts((cur) => [...cur, alert]);
    setTimeout(() => dismissToast(alert.id), 8000);
  }, [dismissToast]);

  function toggleInterrupt() {
    setNoInterrupt((v) => {
      const next = !v;
      if (v && !next) {
        // Turning focus mode off — flush anything held back as a digest, not a flood of toasts.
        setShowHeld(heldQueue.length > 0);
      }
      return next;
    });
  }

  function clearHeld() {
    setHeldQueue([]);
    setShowHeld(false);
  }

  const openCount = tasks.filter((t) => t.status === "open").length;

  const navItems = [
    { href: "/visits", label: "Visits" },
    { href: "/", label: "Inbox" },
    { href: "/safety", label: "Safety net" },
    { href: "/tasks", label: "Tasks", badge: openCount > 0 ? openCount : null },
    ...(profile?.role === "admin" ? [{ href: "/admin", label: "Admin", badge: null }] : []),
  ];

  return (
    <TaskContext.Provider value={{ tasks, openCount, addTask, refreshTasks }}>
      <NotificationContext.Provider value={{ notify }}>
        {/* Top nav */}
        <header style={{
          background: "var(--surface)",
          borderBottom: "1px solid var(--border)",
          position: "sticky", top: 0, zIndex: 30,
        }}>
          <div style={{ maxWidth: 900, margin: "0 auto", padding: "0 16px", display: "flex", alignItems: "center", height: 48, gap: 24 }}>
            {/* Wordmark + clinic */}
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: "var(--brand)", letterSpacing: "-0.02em" }}>
                Dispatch
              </span>
              {profile?.clinic_name && (
                <span style={{
                  fontSize: 12, color: "var(--text-3)", paddingLeft: 8, borderLeft: "1px solid var(--border)",
                  maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>
                  {profile.clinic_name}
                </span>
              )}
            </div>

            {/* Nav links */}
            <nav style={{ display: "flex", gap: 4 }}>
              {navItems.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "4px 10px", borderRadius: 6, fontSize: 13, fontWeight: 500,
                      color: active ? "var(--brand)" : "var(--text-2)",
                      background: active ? "var(--brand-light)" : "transparent",
                      transition: "background 0.1s",
                    }}
                  >
                    {item.label}
                    {item.badge != null && (
                      <span style={{
                        background: "var(--badge-bg)", color: "var(--badge-text)",
                        borderRadius: 10, fontSize: 11, fontWeight: 700,
                        padding: "1px 6px", minWidth: 18, textAlign: "center",
                      }}>
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
              <a
                href="/pitch-deck.html"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "4px 10px", borderRadius: 6, fontSize: 13, fontWeight: 500,
                  color: "var(--text-2)",
                  transition: "background 0.1s",
                }}
              >
                About ↗
              </a>
            </nav>

            {/* Spacer */}
            <div style={{ flex: 1 }} />

            {/* Do not disturb toggle */}
            <div style={{ position: "relative" }}>
              <button
                onClick={toggleInterrupt}
                role="switch"
                aria-checked={noInterrupt}
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "4px 10px 4px 12px", borderRadius: 100, fontSize: 12, fontWeight: 500,
                  border: `1px solid ${noInterrupt ? "var(--urgent-border)" : "var(--border)"}`,
                  background: noInterrupt ? "var(--urgent-bg)" : "var(--surface)",
                  color: noInterrupt ? "var(--urgent-text)" : "var(--text-3)",
                }}
                title="Critical alerts always break through. Everything else queues until you turn this off."
              >
                Do not disturb
                {/* Slider track */}
                <span style={{
                  position: "relative", width: 30, height: 17, borderRadius: 100, flexShrink: 0,
                  background: noInterrupt ? "var(--urgent-text)" : "var(--border-strong)",
                  transition: "background 0.15s",
                }}>
                  <span style={{
                    position: "absolute", top: 2, left: noInterrupt ? 15 : 2,
                    width: 13, height: 13, borderRadius: "50%", background: "#fff",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.3)", transition: "left 0.15s",
                  }} />
                </span>
                {noInterrupt && heldQueue.length > 0 && (
                  <span style={{
                    background: "var(--urgent-text)", color: "#fff",
                    borderRadius: 10, fontSize: 10, fontWeight: 700,
                    padding: "1px 6px", minWidth: 16, textAlign: "center",
                  }}>
                    {heldQueue.length}
                  </span>
                )}
              </button>

              {/* Held-alert digest, shown after focus mode ends */}
              {showHeld && heldQueue.length > 0 && (
                <div style={{
                  position: "absolute", top: "calc(100% + 6px)", right: 0,
                  width: 300, background: "var(--surface)", border: "1px solid var(--border)",
                  borderRadius: 8, boxShadow: "0 6px 20px rgba(0,0,0,0.12)", zIndex: 50,
                  padding: 10,
                }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
                    While you were focused
                  </div>
                  {heldQueue.map((a) => (
                    <div key={a.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{a.patientName}</div>
                      <div style={{ fontSize: 12, color: "var(--text-2)" }}>{a.summary}</div>
                    </div>
                  ))}
                  <button
                    onClick={clearHeld}
                    style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: "var(--brand)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                  >
                    Dismiss all
                  </button>
                </div>
              )}
            </div>

            {/* User + sign out */}
            {profile && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, borderLeft: "1px solid var(--border)", paddingLeft: 16 }}>
                {profile.role === "admin" && (
                  <span style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
                    padding: "2px 6px", borderRadius: 4,
                    background: "var(--brand-light)", color: "var(--brand)",
                    textTransform: "uppercase",
                  }}>
                    Admin
                  </span>
                )}
                <span style={{ fontSize: 12, color: "var(--text-3)", maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {profile.full_name ?? profile.email}
                </span>
                <button
                  onClick={handleResetDemo}
                  disabled={resetting}
                  title="Clear all triage actions, tasks, and form/referral results — restores the demo to a fresh state"
                  style={{
                    fontSize: 12, fontWeight: 600, color: "var(--text-3)",
                    padding: "3px 8px", borderRadius: 5, border: "1px solid var(--border)",
                    background: "var(--surface)", cursor: resetting ? "default" : "pointer",
                    opacity: resetting ? 0.6 : 1,
                  }}
                >
                  {resetting ? "Resetting…" : "↺ Reset demo"}
                </button>
                <button
                  onClick={handleSignOut}
                  style={{
                    fontSize: 12, fontWeight: 600, color: "var(--text-3)",
                    padding: "3px 8px", borderRadius: 5, border: "1px solid var(--border)",
                    background: "var(--surface)", cursor: "pointer",
                  }}
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main style={{ maxWidth: 900, margin: "0 auto", padding: "24px 16px 80px", minHeight: "calc(100vh - 48px)" }}>
          {children}
        </main>

        {/* Live alert toasts — suppressed for non-critical items while "Don't interrupt" is on */}
        <div style={{ position: "fixed", bottom: 24, right: 24, display: "flex", flexDirection: "column", gap: 8, zIndex: 100, width: 320 }}>
          {toasts.map((t) => (
            <div
              key={t.id}
              style={{
                background: "var(--surface)", border: "1px solid var(--border)",
                borderLeft: `3px solid ${t.urgency === "critical" ? "var(--critical-text)" : "#b45309"}`,
                borderRadius: 8, padding: "10px 12px", boxShadow: "0 6px 20px rgba(0,0,0,0.14)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: t.urgency === "critical" ? "var(--critical-text)" : "#b45309", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {t.urgency === "critical" ? "Critical result" : "New result"}
                </span>
                <button onClick={() => dismissToast(t.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-3)", fontSize: 13, lineHeight: 1, padding: 0 }}>×</button>
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{t.patientName}</div>
              <div style={{ fontSize: 12, color: "var(--text-2)" }}>{t.summary}</div>
            </div>
          ))}
        </div>
      </NotificationContext.Provider>
    </TaskContext.Provider>
  );
}
