"use client";

import { useState, useEffect, useCallback, createContext, useContext } from "react";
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

// ── Interrupt toggle context ──────────────────────────────────────────────────

export const InterruptContext = createContext(false);
export function useInterruptMode() { return useContext(InterruptContext); }

// ─────────────────────────────────────────────────────────────────────────────

interface Profile {
  id: string;
  full_name: string | null;
  role: "admin" | "clinician";
  email: string | null;
  clinic_id: string | null;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [noInterrupt, setNoInterrupt] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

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

  const openCount = tasks.filter((t) => t.status === "open").length;

  const navItems = [
    { href: "/", label: "Inbox" },
    { href: "/safety", label: "Safety net" },
    { href: "/tasks", label: "Tasks", badge: openCount > 0 ? openCount : null },
    ...(profile?.role === "admin" ? [{ href: "/admin", label: "Admin", badge: null }] : []),
  ];

  return (
    <TaskContext.Provider value={{ tasks, openCount, addTask, refreshTasks }}>
      <InterruptContext.Provider value={noInterrupt}>
        {/* Top nav */}
        <header style={{
          background: "var(--surface)",
          borderBottom: "1px solid var(--border)",
          position: "sticky", top: 0, zIndex: 30,
        }}>
          <div style={{ maxWidth: 900, margin: "0 auto", padding: "0 16px", display: "flex", alignItems: "center", height: 48, gap: 24 }}>
            {/* Wordmark */}
            <span style={{ fontWeight: 700, fontSize: 15, color: "var(--brand)", letterSpacing: "-0.02em" }}>
              Dispatch
            </span>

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
                href="/slides.html"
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

            {/* Don't interrupt toggle */}
            <button
              onClick={() => setNoInterrupt((v) => !v)}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 500,
                border: "1px solid var(--border)",
                background: noInterrupt ? "var(--urgent-bg)" : "var(--surface)",
                color: noInterrupt ? "var(--urgent-text)" : "var(--text-3)",
              }}
              title="Suppress non-critical notifications while you focus"
            >
              {noInterrupt ? "⏸ Do not disturb" : "⏸ Don't interrupt"}
            </button>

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
      </InterruptContext.Provider>
    </TaskContext.Provider>
  );
}
