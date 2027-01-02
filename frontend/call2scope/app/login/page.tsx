"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, formatApiError, setStoredToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await apiFetch("/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(formatApiError(data?.detail));
        return;
      }

      if (data?.access_token) setStoredToken(data.access_token);
      router.push("/dashboard");
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col">
      <header className="border-b border-border/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground"
          >
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span>WARelay</span>
          </Link>
          <Link
            href="/signup"
            className="text-sm text-muted hover:text-foreground transition-colors"
          >
            Sign up
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Log in to WARelay
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Manage your orders, WhatsApp settings, and API keys.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs text-muted mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourstore.com"
                className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs text-muted mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent transition-colors"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#b43428]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink text-sm font-medium transition-colors cursor-pointer"
            >
              {loading ? "Logging in..." : "Log in"}
            </button>
          </form>

          <p className="mt-6 text-xs text-subtle text-center">
            New to WARelay?{" "}
            <Link
              href="/signup"
              className="text-foreground underline underline-offset-4 decoration-border hover:decoration-accent"
            >
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
