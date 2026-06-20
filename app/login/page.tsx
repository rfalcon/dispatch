"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const DEMO_EMAIL = "dispatch_demo@dispatch.app";
const DEMO_PASSWORD = "dispatch";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleDemoLogin() {
    setDemoLoading(true);
    setError("");
    setMessage("");

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    });
    if (error) {
      setError(error.message);
      setDemoLoading(false);
    } else {
      router.push("/");
      router.refresh();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const supabase = createSupabaseBrowserClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
      } else {
        router.push("/");
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${location.origin}/auth/callback` },
      });
      if (error) {
        setError(error.message);
      } else {
        setMessage("Check your email for a confirmation link, then sign in.");
        setMode("signin");
      }
    }

    setLoading(false);
  }

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "var(--bg)", padding: "24px 16px",
    }}>
      <div style={{
        width: "100%", maxWidth: 380,
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: 12, padding: "32px 28px",
      }}>
        {/* Wordmark */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontWeight: 700, fontSize: 20, color: "var(--brand)", letterSpacing: "-0.02em" }}>
            Dispatch
          </div>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 3 }}>
            {mode === "signin" ? "Sign in to your clinic" : "Create your account"}
          </div>
        </div>

        {mode === "signin" && (
          <>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={demoLoading || loading}
              style={{
                width: "100%", padding: "9px",
                background: demoLoading ? "var(--text-3)" : "var(--brand-light)",
                color: "var(--brand)", border: "1px solid var(--brand)", borderRadius: 6,
                fontSize: 14, fontWeight: 600, cursor: demoLoading ? "default" : "pointer",
                marginBottom: 8,
              }}
            >
              {demoLoading ? "Signing in…" : "Try the demo ▸"}
            </button>
            <div style={{ fontSize: 11, color: "var(--text-3)", textAlign: "center", marginBottom: 18 }}>
              user: {DEMO_EMAIL} · password: {DEMO_PASSWORD}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
              <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
              <span style={{ fontSize: 11, color: "var(--text-3)" }}>or sign in manually</span>
              <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-2)", marginBottom: 5 }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@clinic.ca"
              style={{
                width: "100%", padding: "8px 10px",
                border: "1px solid var(--border)", borderRadius: 6,
                fontSize: 14, fontFamily: "inherit", color: "var(--text)",
                background: "var(--bg)",
              }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-2)", marginBottom: 5 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder={mode === "signup" ? "At least 6 characters" : ""}
              style={{
                width: "100%", padding: "8px 10px",
                border: "1px solid var(--border)", borderRadius: 6,
                fontSize: 14, fontFamily: "inherit", color: "var(--text)",
                background: "var(--bg)",
              }}
            />
          </div>

          {error && (
            <div style={{
              fontSize: 13, color: "var(--critical-text)",
              background: "var(--critical-bg)", border: "1px solid var(--critical-border)",
              borderRadius: 6, padding: "8px 10px", marginBottom: 14,
            }}>
              {error}
            </div>
          )}

          {message && (
            <div style={{
              fontSize: 13, color: "var(--normal-text)",
              background: "var(--normal-bg)", border: "1px solid #bbf7d0",
              borderRadius: 6, padding: "8px 10px", marginBottom: 14,
            }}>
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: "9px",
              background: loading ? "var(--text-3)" : "var(--brand)",
              color: "#fff", borderRadius: 6,
              fontSize: 14, fontWeight: 600, cursor: loading ? "default" : "pointer",
              transition: "background 0.15s",
            }}
          >
            {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: "center", fontSize: 13, color: "var(--text-3)" }}>
          {mode === "signin" ? (
            <>
              New to Dispatch?{" "}
              <button
                onClick={() => { setMode("signup"); setError(""); setMessage(""); }}
                style={{ color: "var(--brand)", fontWeight: 600, cursor: "pointer" }}
              >
                Create account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => { setMode("signin"); setError(""); setMessage(""); }}
                style={{ color: "var(--brand)", fontWeight: 600, cursor: "pointer" }}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
