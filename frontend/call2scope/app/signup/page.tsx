"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  apiFetch,
  formatApiError,
  setOneTimeApiKey,
  setStoredToken,
} from "@/lib/api";

export default function SignupPage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch("/v1/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          business_name: businessName.trim(),
          email: email.trim(),
          password,
          whatsapp_number: whatsappNumber.trim() || null,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(formatApiError(data?.detail));
        return;
      }

      if (data?.access_token) setStoredToken(data.access_token);
      if (data?.api_key) setOneTimeApiKey(data.api_key);
      router.push("/dashboard?tab=settings");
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
            href="/login"
            className="text-sm text-muted hover:text-foreground transition-colors"
          >
            Log in
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Create your workspace
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Start a 5-day free trial and get your live API key instantly.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="business-name"
                className="block text-xs text-muted mb-1.5"
              >
                Business name
              </label>
              <input
                id="business-name"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Breeze Weave"
                className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent transition-colors"
              />
            </div>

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
                htmlFor="whatsapp"
                className="block text-xs text-muted mb-1.5"
              >
                WhatsApp number <span className="text-subtle">(optional)</span>
              </label>
              <input
                id="whatsapp"
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+923001234567"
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
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent transition-colors"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#e58577]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink text-sm font-medium transition-colors cursor-pointer"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-xs text-subtle text-center">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-foreground underline underline-offset-4 decoration-border hover:decoration-accent"
            >
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
