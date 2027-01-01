"use client";

import React, { useState } from "react";
import Link from "next/link";

function getApiBase() {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return "http://localhost:8000";
}

function formatError(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === "object" && "msg" in first) {
      return String(first.msg);
    }
  }
  return "Could not submit your registration. Please check your details and try again.";
}

const CAPABILITIES = [
  "WhatsApp Cloud API",
  "Voice Transcription",
  "POST /v1/checkout/session",
  "Payment Screenshots & Links",
  "Postgres Order Ledger",
];

const WAVE_HEIGHTS = [
  5, 11, 18, 9, 20, 14, 7, 16, 22, 12, 8, 17, 10, 15, 7, 13, 6, 10, 14, 8,
];

export default function HomePage() {
  const [mode, setMode] = useState<"voice" | "checkout">("voice");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [businessType, setBusinessType] = useState("agency");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "already_joined" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = whatsappNumber.trim();

    if (!trimmedName || !trimmedEmail) {
      setStatus("error");
      setMessage("Please enter both your name and email.");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch(`${getApiBase()}/v1/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          whatsapp_number: trimmedPhone || null,
          business_type: businessType,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setStatus("error");
        setMessage(formatError(data?.detail));
        return;
      }

      if (data?.status === "already_joined") {
        setStatus("already_joined");
        setMessage(data.message || "You're already on the waitlist.");
      } else {
        setStatus("success");
        setName("");
        setEmail("");
        setWhatsappNumber("");
        setMessage(
          "Your registration has been received. We'll inform you when the app goes live."
        );
      }
    } catch {
      setStatus("error");
      setMessage("Unable to reach the server. Please try again in a moment.");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans overflow-x-clip">
      {/* Compact Header Bar — inspired by notara.ai */}
      <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md border-b border-border/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground"
          >
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span>WARelay</span>
          </Link>

          <nav className="hidden sm:flex items-center gap-7 text-sm text-muted">
            <a
              href="#workflows"
              className="hover:text-foreground transition-colors"
            >
              Workflows
            </a>
            <Link
              href="/docs"
              className="hover:text-foreground transition-colors"
            >
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-4 text-sm">
            <Link
              href="/docs"
              className="sm:hidden text-muted hover:text-foreground transition-colors"
            >
              Docs
            </Link>
            <Link
              href="/login"
              className="text-muted hover:text-foreground transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="px-3.5 py-1.5 rounded-md bg-foreground hover:bg-white text-background font-medium text-xs sm:text-sm transition-colors"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Airy Centered Hero */}
        <section className="pt-14 sm:pt-20 pb-10 sm:pb-14 text-center">
          <h1 className="text-[34px] sm:text-[52px] lg:text-[58px] font-semibold tracking-[-0.04em] leading-[1.06] text-foreground max-w-3xl mx-auto">
            One WhatsApp relay for briefs and orders.
          </h1>
          <p className="mt-5 text-[15px] sm:text-[17px] text-muted leading-relaxed max-w-xl mx-auto">
            Turn messy client voice notes into clean project briefs, and turn
            store carts into tracked WhatsApp orders you approve right in chat.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3">
            <a
              href="#waitlist"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm transition-colors"
            >
              <span>Get early access</span>
              <span aria-hidden="true">→</span>
            </a>
            <span className="text-xs text-subtle">
              5-day free trial · 50% off for first 20 founding teams
            </span>
          </div>
        </section>

        {/* Overlapping Dual-Window Stage (notara.ai motif) */}
        <section className="pb-12 sm:pb-16">
          <div className="relative rounded-2xl border border-border overflow-hidden bg-[radial-gradient(ellipse_80%_70%_at_50%_0%,#1c2e27_0%,#111514_55%,#0d0e0e_100%)] p-4 sm:p-8 lg:p-10">
            {/* Subtle top mode switch */}
            <div className="flex justify-center mb-6 sm:mb-8">
              <div className="inline-flex p-1 rounded-lg bg-background/80 border border-border backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setMode("voice")}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    mode === "voice"
                      ? "bg-surface-elevated text-foreground border border-border"
                      : "text-muted hover:text-foreground border border-transparent"
                  }`}
                >
                  Voice Brief mode
                </button>
                <button
                  type="button"
                  onClick={() => setMode("checkout")}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    mode === "checkout"
                      ? "bg-surface-elevated text-foreground border border-border"
                      : "text-muted hover:text-foreground border border-transparent"
                  }`}
                >
                  Checkout mode
                </button>
              </div>
            </div>

            {/* Overlapping Windows */}
            {mode === "voice" ? (
              <div className="grid lg:grid-cols-12 gap-4 lg:gap-0 items-center">
                {/* Back/Left Window: Raw WhatsApp Voice Note */}
                <div className="lg:col-span-6 lg:pr-0 min-w-0 rounded-xl border border-border bg-[#121413]/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.8)] overflow-hidden lg:-mr-6 z-10">
                  <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-surface-elevated/50">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-border" />
                      <span className="h-2 w-2 rounded-full bg-border" />
                      <span className="h-2 w-2 rounded-full bg-border" />
                    </div>
                    <span className="font-mono text-[11px] text-subtle">
                      whatsapp · incoming
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 space-y-3 text-[13px]">
                    <div className="rounded-lg bg-surface-elevated border border-border p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-[10px] text-subtle">
                          VOICE NOTE · 0:42
                        </span>
                        <span className="font-mono text-[10px] text-accent">
                          transcribed
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 mb-3">
                        <span className="h-6 w-6 rounded-full bg-accent-soft text-accent flex items-center justify-center text-[10px] font-mono shrink-0">
                          ▶
                        </span>
                        <div className="flex items-end gap-[3px] h-6 flex-1 overflow-hidden">
                          {WAVE_HEIGHTS.map((h, i) => (
                            <span
                              key={i}
                              className="w-[3px] rounded-full bg-accent/70 shrink-0"
                              style={{ height: `${h}px` }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-muted italic leading-relaxed">
                        &ldquo;We need to revamp our Shopify store, around 80
                        products, maybe English and Urdu… launch soon.&rdquo;
                      </p>
                    </div>

                    <div className="rounded-lg bg-accent-soft/80 border border-[#233d33] p-3 text-xs text-[#dcece5] leading-relaxed">
                      <span className="block font-mono text-[10px] text-accent mb-1">
                        WARELAY AGENT · FOLLOW-UP
                      </span>
                      1. Which payment gateways do you need?
                      <br />
                      2. Confirmed launch date &amp; budget range?
                    </div>
                  </div>
                </div>

                {/* Front/Right Window: Structured Brief Output */}
                <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#303a36] bg-[#161918] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)] overflow-hidden lg:translate-y-4 z-20">
                  <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-surface-elevated/70">
                    <span className="font-mono text-[11px] text-foreground">
                      brief_041.md
                    </span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-accent-soft text-accent">
                      READY FOR QUOTE
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 space-y-3 font-mono text-[12px]">
                    <div className="flex justify-between gap-4 pb-2.5 border-b border-border/80">
                      <span className="text-subtle">Project</span>
                      <span className="text-foreground text-right">
                        Shopify Store Redesign
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pb-2.5 border-b border-border/80">
                      <span className="text-subtle">Catalog</span>
                      <span className="text-foreground text-right">~80 SKUs</span>
                    </div>
                    <div className="flex justify-between gap-4 pb-2.5 border-b border-border/80">
                      <span className="text-subtle">Languages</span>
                      <span className="text-foreground text-right">
                        English + Urdu
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pb-2.5 border-b border-border/80">
                      <span className="text-subtle">Timeline</span>
                      <span className="text-foreground text-right">
                        3 weeks (Jan 20)
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-subtle">Next step</span>
                      <span className="text-accent text-right">
                        Send estimate
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid lg:grid-cols-12 gap-4 lg:gap-0 items-center">
                {/* Back/Left Window: API Request */}
                <div className="lg:col-span-6 min-w-0 rounded-xl border border-border bg-[#0b0d0c]/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.8)] overflow-hidden lg:-mr-6 z-10">
                  <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-surface-elevated/50">
                    <span className="font-mono text-[11px] text-subtle">
                      POST /v1/checkout/session
                    </span>
                    <span className="font-mono text-[10px] text-accent">
                      200 OK
                    </span>
                  </div>
                  <pre className="p-4 sm:p-5 text-[11.5px] sm:text-[12px] font-mono text-[#e4e3de] overflow-x-auto leading-relaxed">
                    <code>{`{
  "external_order_id": "SHOP-101",
  "currency": "PKR",
  "items": [
    { "sku": "BW-CRM", "qty": 2, "unit_price": 2500 }
  ]
}

→ order_code: "ORD-D944"
→ subtotal:   5000
→ status:     "awaiting_whatsapp"`}</code>
                  </pre>
                </div>

                {/* Front/Right Window: Owner WhatsApp Receipt */}
                <div className="lg:col-span-6 min-w-0 rounded-xl border border-[#303a36] bg-[#161918] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)] overflow-hidden lg:translate-y-4 z-20">
                  <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-surface-elevated/70">
                    <span className="font-mono text-[11px] text-foreground">
                      ORD-D944
                    </span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-accent-soft text-accent">
                      CONFIRMED
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 space-y-3 text-[13px]">
                    <div className="rounded-lg bg-surface-elevated border border-border px-3.5 py-2.5 text-foreground">
                      <span className="block font-mono text-[10px] text-subtle mb-1">
                        CUSTOMER
                      </span>
                      Hi! I want to complete order ORD-D944.
                    </div>
                    <div className="rounded-lg bg-accent-soft/80 border border-[#233d33] px-3.5 py-2.5 text-[#dcece5]">
                      <span className="block font-mono text-[10px] text-accent mb-1">
                        OWNER REPLY
                      </span>
                      <span className="font-mono font-medium">
                        APPROVE ORD-D944
                      </span>
                    </div>
                    <div className="pt-2 border-t border-border flex items-center justify-between font-mono text-[11px] text-muted">
                      <span>PKR 5,000 · Cream Kufi ×2</span>
                      <span className="text-accent">customer notified</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Subtle Capability Strip (notara.ai integration tape) */}
        <section className="py-6 border-t border-b border-border/80 overflow-x-auto">
          <div className="flex items-center justify-start sm:justify-between gap-6 sm:gap-4 font-mono text-[11px] text-subtle whitespace-nowrap">
            {CAPABILITIES.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </section>

        {/* Bento Feature Vignettes */}
        <section id="workflows" className="py-14 sm:py-20 space-y-5 scroll-mt-16">
          <div className="max-w-lg mb-8">
            <h2 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.03em] text-foreground">
              Built for teams that already run on WhatsApp.
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {/* Bento 1: Voice Intake */}
            <div className="rounded-xl border border-border bg-surface p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  Voice notes to Project Briefs
                </h3>
                <p className="mt-2 text-sm text-muted leading-relaxed">
                  Clients send rambling voice notes. WARelay transcribes them,
                  asks only the missing scoping questions, and hands you a clean
                  brief ready to quote.
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-3.5 font-mono text-[12px] space-y-2">
                <div className="flex items-center justify-between text-foreground">
                  <span>brief_041.md</span>
                  <span className="text-accent">ready</span>
                </div>
                <div className="flex items-center justify-between text-subtle">
                  <span>brief_042.md</span>
                  <span>awaiting reply</span>
                </div>
              </div>
            </div>

            {/* Bento 2: Checkout API */}
            <div className="rounded-xl border border-border bg-surface p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  Store carts to tracked orders
                </h3>
                <p className="mt-2 text-sm text-muted leading-relaxed">
                  Keep your storefront as is. Call one endpoint to calculate
                  totals server-side and generate a clean{" "}
                  <code className="font-mono text-[12px] text-foreground">
                    wa.me
                  </code>{" "}
                  checkout redirect.
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-3.5 font-mono text-[12px] space-y-2">
                <div className="flex items-center justify-between text-foreground">
                  <span>ORD-D944 · PKR 5,000</span>
                  <span className="text-accent">confirmed</span>
                </div>
                <div className="flex items-center justify-between text-subtle">
                  <span>ORD-D945 · PKR 2,500</span>
                  <span>under_review</span>
                </div>
              </div>
            </div>
          </div>

          {/* Wide Bento 3: Approve in WhatsApp */}
          <div className="rounded-xl border border-border bg-surface p-6 grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Approve payments without opening a dashboard
              </h3>
              <p className="mt-2 text-sm text-muted leading-relaxed max-w-lg">
                Support manual bank-transfer screenshots or hosted payment links
                per session. Reply{" "}
                <code className="font-mono text-[12px] text-foreground">
                  APPROVE ORD-XXXX
                </code>{" "}
                or{" "}
                <code className="font-mono text-[12px] text-foreground">
                  REJECT ORD-XXXX
                </code>{" "}
                straight from your WhatsApp thread.
              </p>
            </div>
            <div className="md:col-span-5 flex md:justify-end">
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-border hover:border-accent text-sm text-foreground transition-colors"
              >
                <span>Read API Reference</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Waitlist Section */}
        <section
          id="waitlist"
          className="py-14 sm:py-20 border-t border-border/80 grid lg:grid-cols-12 gap-10 items-start scroll-mt-16"
        >
          <div className="lg:col-span-5">
            <h2 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.03em] leading-[1.1] text-foreground">
              Lock in your founding spot.
            </h2>
            <p className="mt-3 text-sm text-muted leading-relaxed max-w-sm">
              Early access comes with a 5-day free trial and 50% off for the
              first 20 stores and agencies on WARelay.
            </p>
          </div>

          <div className="lg:col-span-7 min-w-0">
            {status === "success" ? (
              <div className="rounded-xl border border-border bg-surface p-6 sm:p-7">
                <p className="font-mono text-[11px] uppercase tracking-wider text-accent">
                  Registered
                </p>
                <p className="mt-2 text-[15px] text-foreground leading-relaxed">
                  {message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setMessage("");
                  }}
                  className="mt-4 text-xs text-muted hover:text-foreground underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Register another email
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-xl border border-border bg-surface p-5 sm:p-7 space-y-4"
                noValidate
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="name"
                      className="block text-xs text-muted mb-1.5"
                    >
                      Name
                    </label>
                    <input
                      id="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ali Khan"
                      className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="email"
                      className="block text-xs text-muted mb-1.5"
                    >
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ali@studio.com"
                      className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent transition-colors"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="whatsapp"
                      className="block text-xs text-muted mb-1.5"
                    >
                      WhatsApp <span className="text-subtle">(optional)</span>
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
                      htmlFor="business-type"
                      className="block text-xs text-muted mb-1.5"
                    >
                      Primary workflow
                    </label>
                    <select
                      id="business-type"
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground focus:outline-none focus:border-accent transition-colors"
                    >
                      <option value="agency">Agency (Voice Briefs)</option>
                      <option value="ecommerce">
                        Store (WhatsApp Checkout)
                      </option>
                      <option value="freelancer">Freelancer / Solo Dev</option>
                    </select>
                  </div>
                </div>

                <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink text-sm font-medium transition-colors cursor-pointer"
                  >
                    {status === "loading" ? "Submitting..." : "Join waitlist"}
                  </button>
                  <span className="text-xs text-subtle text-center sm:text-left">
                    No spam. We&apos;ll email when WARelay opens.
                  </span>
                </div>

                {message && (
                  <p
                    role="status"
                    className={`text-sm pt-1 ${
                      status === "already_joined"
                        ? "text-[#dfb76c]"
                        : "text-[#e58577]"
                    }`}
                  >
                    {message}
                  </p>
                )}
              </form>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 sm:px-6 py-8 border-t border-border/80 flex items-center justify-between text-xs text-subtle">
        <span>WARelay</span>
        <div className="flex items-center gap-5">
          <Link href="/docs" className="hover:text-foreground transition-colors">
            Docs
          </Link>
          <Link href="/privacy" className="hover:text-foreground transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-foreground transition-colors">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
