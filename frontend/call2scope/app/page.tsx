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
  "Meta Embedded Signup",
];

const WAVE_HEIGHTS = [
  5, 11, 18, 9, 20, 14, 7, 16, 22, 12, 8, 17, 10, 15, 7, 13, 6, 10, 14, 8,
];

/* ---------------------------------- */
/* Playful sticker illustrations      */
/* ---------------------------------- */

function NotebookSticker({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      role="presentation"
    >
      <g transform="rotate(8 32 32)">
        <rect
          x="14"
          y="8"
          width="38"
          height="48"
          rx="5"
          fill="#f27141"
          stroke="#1c1917"
          strokeWidth="2.2"
        />
        <rect x="14" y="8" width="9" height="48" rx="4" fill="#e85d2a" stroke="#1c1917" strokeWidth="2.2" />
        <line x1="30" y1="18" x2="45" y2="18" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="30" y1="26" x2="41" y2="26" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
        <line x1="30" y1="34" x2="44" y2="34" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
        <line x1="30" y1="42" x2="39" y2="42" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
        <circle cx="18.5" cy="16" r="1.4" fill="#f7ede1" />
        <circle cx="18.5" cy="26" r="1.4" fill="#f7ede1" />
        <circle cx="18.5" cy="36" r="1.4" fill="#f7ede1" />
        <circle cx="18.5" cy="46" r="1.4" fill="#f7ede1" />
      </g>
    </svg>
  );
}

function NoteSticker({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      role="presentation"
    >
      <g transform="rotate(-9 32 32)">
        <rect
          x="12"
          y="12"
          width="40"
          height="42"
          rx="4"
          fill="#f6cb3a"
          stroke="#1c1917"
          strokeWidth="2.2"
        />
        <path d="M36 12h12a4 4 0 0 1 4 4v9H36z" fill="#e9b91f" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="20" y="24" width="4" height="4" rx="1" fill="#10762d" stroke="#1c1917" strokeWidth="1.4" />
        <line x1="28" y1="26" x2="45" y2="26" stroke="#1c1917" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="20" y="34" width="4" height="4" rx="1" fill="#10762d" stroke="#1c1917" strokeWidth="1.4" />
        <line x1="28" y1="36" x2="42" y2="36" stroke="#1c1917" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="20" y="44" width="4" height="4" rx="1" fill="#1c1917" />
        <line x1="28" y1="46" x2="38" y2="46" stroke="#1c1917" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
      </g>
    </svg>
  );
}

function PlaneSticker({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      role="presentation"
    >
      <g transform="rotate(-10 32 32)">
        <path
          d="M55 12 9 29l16 6 6 15 8-11 13 5z"
          fill="#ee80b7"
          stroke="#1c1917"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M55 12 25 35l-6 10 6-15z" fill="#f6b3d4" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
        <path d="M31 40l-6 10 11-4z" fill="#d95f9b" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
        <path d="M8 44c4 1 7 0 9-2M4 38c3 1 5 1 7 0" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function PieSticker({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      role="presentation"
    >
      <g transform="rotate(6 32 32)">
        <rect x="9" y="9" width="46" height="46" rx="5" fill="#445bd1" stroke="#1c1917" strokeWidth="2.2" />
        <circle cx="32" cy="32" r="15" fill="#f7ede1" stroke="#1c1917" strokeWidth="2.2" />
        <path d="M32 32V17a15 15 0 0 1 13 7.5z" fill="#f6cb3a" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
        <path d="M32 32l13 7.5A15 15 0 0 1 32 47z" fill="#ee80b7" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
        <path d="M32 32 19 24.5A15 15 0 0 0 19 39.5z" fill="#f27141" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function LogoMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path
        d="M6.8 12.4c1.5 3 3.4 4.4 5.2 4.4s3.7-1.4 5.2-4.4"
        fill="none"
        stroke="#f7ede1"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="15.6" cy="8.4" r="1.7" fill="#ee80b7" />
    </svg>
  );
}

function IconHome() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 9.5 10 4l6.5 5.5V16a1 1 0 0 1-1 1h-3.5v-4h-4v4H4.5a1 1 0 0 1-1-1z" />
    </svg>
  );
}

function IconBag() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 7h10l1 9.5H4z" />
      <path d="M7.5 7a2.5 2.5 0 0 1 5 0" />
    </svg>
  );
}

function IconChat() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5h12v8H9.5L6 16v-2.5H4z" />
    </svg>
  );
}

function IconMic() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7.5" y="3" width="5" height="9" rx="2.5" />
      <path d="M5 9.5a5 5 0 0 0 10 0M10 14.5V17" />
    </svg>
  );
}

function IconBolt() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 2.5 4.5 11h4l-1 6.5L15 9h-4z" />
    </svg>
  );
}

function IconGear() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10" cy="10" r="2.5" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
    </svg>
  );
}

/* ---------------------------------- */
/* Page                                */
/* ---------------------------------- */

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
      {/* Announcement bar */}
      <div className="bg-[#ee80b7] text-[#1c1917]">
        <div className="max-w-6xl mx-auto px-4 min-h-8 py-1.5 flex items-center justify-center gap-2 text-center text-[12px] sm:text-[13px]">
          <span className="font-mono text-[9.5px] uppercase tracking-wider bg-[#f7ede1] border border-[#1c1917]/20 px-1.5 py-0.5 rounded">
            New
          </span>
          <span className="font-medium">
            WARelay is live — voice briefs &amp; WhatsApp checkout in one relay.
          </span>
          <Link
            href="/docs"
            className="hidden sm:inline underline underline-offset-2 decoration-[#1c1917]/50 hover:decoration-[#1c1917]"
          >
            Read the announcement →
          </Link>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[#1c1917]/15 bg-background/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-[22px] font-semibold tracking-[-0.02em] text-foreground font-display"
          >
            <LogoMark className="h-5 w-5 text-foreground" />
            <span>WARelay</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-muted">
            <a href="#workflows" className="hover:text-foreground transition-colors">
              Workflows
            </a>
            <a href="#demo" className="hover:text-foreground transition-colors">
              Product
            </a>
            <Link href="/docs" className="hover:text-foreground transition-colors">
              Docs
            </Link>
            <a href="#waitlist" className="hover:text-foreground transition-colors">
              Early access
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="hidden sm:inline-flex text-sm text-muted hover:text-foreground transition-colors px-2"
            >
              Log in
            </Link>
            <Link
              href="/docs"
              className="hidden lg:inline-flex items-center px-3.5 py-1.5 rounded-md border border-[#1c1917] text-[13px] font-medium text-foreground hover:bg-[#1c1917]/5 transition-colors"
            >
              Live demo
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center px-3.5 py-1.5 rounded-md bg-[#1c1917] text-[#f7ede1] text-[13px] font-medium hover:bg-[#2e2925] transition-colors"
            >
              Start for free
            </Link>
          </div>
        </div>
      </header>

      <main className="overflow-hidden">
        {/* Hero */}
        <section className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-10 text-center">
          <h1 className="font-display text-[42px] sm:text-[62px] lg:text-[78px] leading-[0.98] tracking-[-0.035em] text-foreground max-w-5xl mx-auto">
            Give your{" "}
            <NotebookSticker className="inline-block h-[0.78em] w-auto align-middle -translate-y-[0.04em] -rotate-6 mx-0.5" />{" "}
            WhatsApp
            <br className="hidden sm:block" /> a{" "}
            <NoteSticker className="inline-block h-[0.78em] w-auto align-middle -translate-y-[0.04em] rotate-3 mx-0.5" />{" "}
            <span className="italic text-[#e8552d]">relay</span> for briefs
            <br className="hidden sm:block" /> &amp;{" "}
            <PieSticker className="inline-block h-[0.78em] w-auto align-middle -translate-y-[0.04em] rotate-3 mx-0.5" />{" "}
            orders{" "}
            <PlaneSticker className="inline-block h-[0.86em] w-auto align-middle -translate-y-[0.04em] -rotate-6 mx-0.5" />
          </h1>

          <p className="mt-6 text-[15px] sm:text-[17px] text-muted leading-relaxed max-w-2xl mx-auto">
            WARelay is the WhatsApp relay for modern teams. Turn rambling voice
            notes into scoped project briefs, and store carts into tracked
            ORD-XXXX orders you approve right in chat.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/signup" className="btn-ink px-6 py-3 text-[15px]">
              Start for free
              <span aria-hidden="true">→</span>
            </Link>
            <Link href="/dashboard" className="btn-outline px-6 py-3 text-[15px]">
              Try the live demo
            </Link>
          </div>

          <div className="mt-5 flex flex-col items-center gap-1.5">
            <span className="text-xs text-subtle">
              5-day free trial · No card required · 50% off for first 20 teams
            </span>
            <a
              href="#demo"
              className="mt-2 inline-flex flex-col items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground transition-colors"
            >
              <span>See it in action</span>
              <svg
                viewBox="0 0 48 34"
                className="h-7 w-9 text-foreground"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M28 3c-6 8 2 13-7 18-5 3-11 5-15 9" />
                <path d="M6 30l2-8 7 6z" fill="currentColor" />
              </svg>
            </a>
          </div>
        </section>

        {/* Hero mockup */}
        <section className="relative max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20">
          <div className="relative rounded-[28px] border border-[#1c1917]/10 bg-[#ead8c4] px-4 py-6 sm:p-8 lg:p-12 overflow-hidden">
            {/* decorative clouds */}
            <div className="pointer-events-none absolute -left-8 bottom-8 h-24 w-44 rounded-full bg-[#f7ede1]/80 blur-[1px]" />
            <div className="pointer-events-none absolute -right-6 top-6 h-24 w-52 rounded-full bg-[#f7ede1]/70 blur-[1px]" />

            <div className="relative grid lg:grid-cols-12 gap-6 items-center">
              {/* Dashboard window */}
              <div className="lg:col-span-8 rounded-2xl border border-[#1c1917]/10 bg-[#fdf8f2] shadow-[0_30px_80px_-32px_rgba(28,25,23,0.45)] overflow-hidden">
                <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[#1c1917]/10 bg-[#f8efe3]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f27141]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f6cb3a]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10762d]" />
                  </div>
                  <span className="font-mono text-[10px] text-subtle">
                    app.warelay.com / home
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] text-[#10762d]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10762d]" />
                    Live
                  </span>
                </div>

                <div className="flex">
                  <aside className="hidden sm:flex flex-col items-center gap-4 w-12 py-4 border-r border-[#1c1917]/10 bg-[#f8efe3] text-muted">
                    <span className="h-7 w-7 rounded-lg bg-[#1c1917] text-[#f7ede1] flex items-center justify-center">
                      <IconHome />
                    </span>
                    <span className="h-7 w-7 rounded-lg hover:bg-[#1c1917]/5 flex items-center justify-center">
                      <IconBag />
                    </span>
                    <span className="h-7 w-7 rounded-lg hover:bg-[#1c1917]/5 flex items-center justify-center">
                      <IconChat />
                    </span>
                    <span className="h-7 w-7 rounded-lg hover:bg-[#1c1917]/5 flex items-center justify-center">
                      <IconMic />
                    </span>
                    <span className="h-7 w-7 rounded-lg hover:bg-[#1c1917]/5 flex items-center justify-center mt-auto">
                      <IconGear />
                    </span>
                  </aside>

                  <div className="flex-1 min-w-0 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-subtle">Workspace</p>
                        <p className="text-base font-semibold tracking-tight text-foreground">
                          Orders
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1c1917] text-[#f7ede1] text-[11px] font-medium">
                        + New checkout
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-[#1c1917]/10 bg-white/60 p-3">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-subtle">
                          Orders today
                        </p>
                        <p className="mt-1 font-display text-xl text-foreground">
                          18
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#1c1917]/10 bg-[#fbe0d2] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#a63c1a]">
                          Awaiting review
                        </p>
                        <p className="mt-1 font-display text-xl text-foreground">
                          4
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#1c1917]/10 bg-[#e6f3ea] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#10762d]">
                          Confirmed
                        </p>
                        <p className="mt-1 font-display text-xl text-foreground">
                          12
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-[#1c1917]/10 bg-white/55 divide-y divide-[#1c1917]/8 overflow-hidden">
                      {[
                        {
                          code: "ORD-D944",
                          item: "Cream Crochet Kufi ×2",
                          amount: "PKR 5,000",
                          status: "confirmed",
                          tone: "bg-[#e6f3ea] text-[#10762d] border-[#bfdcc5]",
                        },
                        {
                          code: "ORD-D945",
                          item: "Obsidian Crochet Kufi ×1",
                          amount: "PKR 2,500",
                          status: "under review",
                          tone: "bg-[#fbf0c9] text-[#8a5a00] border-[#e8d38f]",
                        },
                        {
                          code: "BRIEF-041",
                          item: "Shopify store redesign",
                          amount: "Voice brief",
                          status: "ready for quote",
                          tone: "bg-[#e3e7fb] text-[#3648b3] border-[#c2cbf0]",
                        },
                      ].map((row) => (
                        <div
                          key={row.code}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] font-medium text-foreground">
                              {row.code}
                            </p>
                            <p className="text-[11px] text-muted truncate">
                              {row.item}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="hidden sm:inline font-mono text-[11px] text-foreground">
                              {row.amount}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[9.5px] font-medium whitespace-nowrap ${row.tone}`}
                            >
                              {row.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating WhatsApp chat */}
              <div className="lg:col-span-4 relative lg:-ml-10 lg:translate-y-4 z-10">
                <div className="rounded-2xl border border-[#1c1917]/12 bg-[#fffaf4] shadow-[0_28px_70px_-24px_rgba(28,25,23,0.5)] overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#1c1917]/10 bg-[#f8efe3]">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                      <span className="font-mono text-[10.5px] text-foreground">
                        WhatsApp · ORD-D944
                      </span>
                    </div>
                    <span className="font-mono text-[9.5px] text-subtle">
                      2m ago
                    </span>
                  </div>
                  <div className="p-4 space-y-2.5 text-[12px] leading-relaxed">
                    <div className="ml-auto max-w-[88%] rounded-xl rounded-br-sm bg-[#f1e4d6] border border-[#1c1917]/8 px-3 py-2 text-foreground">
                      Hi! I want to complete order ORD-D944.
                    </div>
                    <div className="max-w-[92%] rounded-xl rounded-bl-sm bg-[#e6f3ea] border border-[#10762d]/20 px-3 py-2 text-[#144a27]">
                      <span className="block font-mono text-[9px] uppercase tracking-wider text-[#10762d] mb-1">
                        WARelay agent
                      </span>
                      Order total: PKR 5,000. Send your delivery address and
                      payment screenshot here.
                    </div>
                    <div className="ml-auto max-w-[86%] rounded-xl rounded-br-sm bg-[#1c1917] px-3 py-2 text-[#f7ede1] font-mono text-[11px]">
                      APPROVE ORD-D944
                    </div>
                    <div className="pt-2.5 border-t border-[#1c1917]/10 flex items-center justify-between font-mono text-[9.5px] text-subtle">
                      <span>Customer notified</span>
                      <span className="text-[#10762d]">✓ Confirmed</span>
                    </div>
                  </div>
                </div>

                <div className="absolute -top-5 -right-2 hidden sm:flex items-center gap-1.5 rounded-lg border border-[#1c1917] bg-[#f6cb3a] px-2.5 py-1.5 text-[10.5px] font-medium shadow-[3px_3px_0_#1c1917] animate-floaty">
                  <IconBolt />
                  Brief ready
                </div>
                <div className="absolute -bottom-5 -left-2 hidden sm:flex items-center gap-1.5 rounded-lg border border-[#1c1917] bg-[#ee80b7] px-2.5 py-1.5 text-[10.5px] font-medium shadow-[3px_3px_0_#1c1917]">
                  New order · ORD-D946
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capability marquee */}
        <section className="border-y border-[#1c1917]/15 bg-[#f3e6d7]/70 py-3.5 overflow-hidden">
          <div className="flex w-max animate-marquee items-center gap-8 pr-8 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            {[...CAPABILITIES, ...CAPABILITIES].map((item, i) => (
              <span key={`${item}-${i}`} className="inline-flex items-center gap-8 whitespace-nowrap">
                <span>{item}</span>
                <span className="text-[#e8552d]">✦</span>
              </span>
            ))}
          </div>
        </section>

        {/* Product / interactive demo */}
        <section id="demo" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28 scroll-mt-16">
          <div className="text-center max-w-2xl mx-auto">
            <span className="chip-label">Works with your storefront</span>
            <h2 className="mt-4 font-display text-[34px] sm:text-[48px] leading-[1.02] tracking-[-0.03em] text-foreground">
              Turn WhatsApp into your order desk.
            </h2>
            <p className="mt-4 text-[15px] text-muted leading-relaxed">
              One API call turns a cart into a tracked order. Customers finish
              on WhatsApp, you approve in chat, and every step lands in your
              Postgres ledger.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/dashboard" className="btn-ink">
                Try the live test store
                <span aria-hidden="true">→</span>
              </Link>
              <Link href="/docs" className="btn-outline">
                Read the setup guide
              </Link>
            </div>
          </div>

          {/* Orange framed stage */}
          <div className="relative mt-12 rounded-[24px] bg-[#f27141] p-4 sm:p-8 lg:p-10 overflow-hidden">
            <div className="pixel-math absolute top-3 right-4 sm:top-5 sm:right-7 text-[#f7ede1]/85 rotate-[-2deg]">
              +−++×÷==±
              <br />
              ×±++−=
              <br />
              x÷=×÷
            </div>
            <div className="pixel-math absolute bottom-3 left-4 sm:bottom-5 sm:left-7 text-[#f7ede1]/85 rotate-[2deg]">
              −=+±
              <br />
              ++×−=
              <br />
              =×−+
              <br />
              +×÷×=
            </div>

            <div className="relative z-10">
              {/* mode switch */}
              <div className="flex justify-center mb-6 sm:mb-8">
                <div className="inline-flex p-1 rounded-lg bg-[#fdf8f2] border border-[#1c1917]/15 shadow-[0_10px_25px_-15px_rgba(28,25,23,0.6)]">
                  <button
                    type="button"
                    onClick={() => setMode("voice")}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      mode === "voice"
                        ? "bg-[#1c1917] text-[#f7ede1]"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    Voice Brief mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("checkout")}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      mode === "checkout"
                        ? "bg-[#1c1917] text-[#f7ede1]"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    Checkout mode
                  </button>
                </div>
              </div>

              {mode === "voice" ? (
                <div className="grid lg:grid-cols-12 gap-4 lg:gap-0 items-center">
                  {/* dark phone/chat card */}
                  <div className="lg:col-span-6 min-w-0 rounded-2xl border border-[#1c1917]/20 bg-[#1c1917] text-[#f7ede1] shadow-[0_24px_60px_-24px_rgba(28,25,23,0.65)] overflow-hidden lg:-mr-5 z-10">
                    <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#f27141]" />
                        <span className="h-2 w-2 rounded-full bg-[#f6cb3a]" />
                        <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                      </div>
                      <span className="font-mono text-[10.5px] text-[#b8aa9b]">
                        whatsapp · incoming
                      </span>
                    </div>
                    <div className="p-4 sm:p-5 space-y-3 text-[13px]">
                      <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-mono text-[10px] text-[#b8aa9b]">
                            VOICE NOTE · 0:42
                          </span>
                          <span className="font-mono text-[10px] text-[#8fe0ab]">
                            transcribed
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 mb-3">
                          <span className="h-6 w-6 rounded-full bg-[#f27141] text-[#1c1917] flex items-center justify-center text-[10px] font-mono shrink-0">
                            ▶
                          </span>
                          <div className="flex items-end gap-[3px] h-6 flex-1 overflow-hidden">
                            {WAVE_HEIGHTS.map((h, i) => (
                              <span
                                key={i}
                                className="w-[3px] rounded-full bg-[#f6cb3a] shrink-0"
                                style={{ height: `${h}px` }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-[#d8cbbd] italic leading-relaxed">
                          &ldquo;We need to revamp our Shopify store, around 80
                          products, maybe English and Urdu… launch soon.&rdquo;
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#2a3a2f] border border-[#3f5a47] p-3 text-xs text-[#dcece5] leading-relaxed">
                        <span className="block font-mono text-[10px] text-[#8fe0ab] mb-1">
                          WARELAY AGENT · FOLLOW-UP
                        </span>
                        1. Which payment gateways do you need?
                        <br />
                        2. Confirmed launch date &amp; budget range?
                      </div>
                    </div>
                  </div>

                  {/* light brief card */}
                  <div className="lg:col-span-6 min-w-0 rounded-2xl border border-[#1c1917]/15 bg-[#fffaf4] text-foreground shadow-[0_32px_80px_-24px_rgba(28,25,23,0.5)] overflow-hidden lg:translate-y-4 z-20">
                    <div className="px-4 py-2.5 border-b border-[#1c1917]/10 flex items-center justify-between bg-[#f8efe3]">
                      <span className="font-mono text-[11px] text-foreground">
                        brief_041.md
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#e6f3ea] text-[#10762d] border border-[#bfdcc5]">
                        READY FOR QUOTE
                      </span>
                    </div>
                    <div className="p-4 sm:p-5 space-y-3 font-mono text-[12px]">
                      <div className="flex justify-between gap-4 pb-2.5 border-b border-[#1c1917]/10">
                        <span className="text-subtle">Project</span>
                        <span className="text-foreground text-right">
                          Shopify Store Redesign
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 pb-2.5 border-b border-[#1c1917]/10">
                        <span className="text-subtle">Catalog</span>
                        <span className="text-foreground text-right">
                          ~80 SKUs
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 pb-2.5 border-b border-[#1c1917]/10">
                        <span className="text-subtle">Languages</span>
                        <span className="text-foreground text-right">
                          English + Urdu
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 pb-2.5 border-b border-[#1c1917]/10">
                        <span className="text-subtle">Timeline</span>
                        <span className="text-foreground text-right">
                          3 weeks (Jan 20)
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-subtle">Next step</span>
                        <span className="text-[#e8552d] text-right">
                          Send estimate
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid lg:grid-cols-12 gap-4 lg:gap-0 items-center">
                  {/* dark API window */}
                  <div className="lg:col-span-6 min-w-0 rounded-2xl border border-[#1c1917]/20 bg-[#1c1917] text-[#f7ede1] shadow-[0_24px_60px_-24px_rgba(28,25,23,0.65)] overflow-hidden lg:-mr-5 z-10">
                    <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-[#b8aa9b]">
                        POST /v1/checkout/session
                      </span>
                      <span className="font-mono text-[10px] text-[#8fe0ab]">
                        200 OK
                      </span>
                    </div>
                    <pre className="p-4 sm:p-5 text-[11.5px] sm:text-[12px] font-mono text-[#f0e6da] overflow-x-auto leading-relaxed">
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

                  {/* light WhatsApp receipt */}
                  <div className="lg:col-span-6 min-w-0 rounded-2xl border border-[#1c1917]/15 bg-[#fffaf4] shadow-[0_32px_80px_-24px_rgba(28,25,23,0.5)] overflow-hidden lg:translate-y-4 z-20">
                    <div className="px-4 py-2.5 border-b border-[#1c1917]/10 flex items-center justify-between bg-[#f8efe3]">
                      <span className="font-mono text-[11px] text-foreground">
                        ORD-D944
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#e6f3ea] text-[#10762d] border border-[#bfdcc5]">
                        CONFIRMED
                      </span>
                    </div>
                    <div className="p-4 sm:p-5 space-y-3 text-[13px]">
                      <div className="rounded-xl bg-[#f8efe3] border border-[#1c1917]/10 px-3.5 py-2.5 text-foreground">
                        <span className="block font-mono text-[10px] text-subtle mb-1">
                          CUSTOMER
                        </span>
                        Hi! I want to complete order ORD-D944.
                      </div>
                      <div className="rounded-xl bg-[#e6f3ea] border border-[#10762d]/20 px-3.5 py-2.5 text-[#144a27]">
                        <span className="block font-mono text-[10px] text-[#10762d] mb-1">
                          OWNER REPLY
                        </span>
                        <span className="font-mono font-medium">
                          APPROVE ORD-D944
                        </span>
                      </div>
                      <div className="pt-2 border-t border-[#1c1917]/10 flex items-center justify-between font-mono text-[11px] text-muted">
                        <span>PKR 5,000 · Cream Kufi ×2</span>
                        <span className="text-[#10762d]">
                          customer notified
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Bento features */}
        <section
          id="workflows"
          className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 sm:pb-28 scroll-mt-16"
        >
          <div className="max-w-2xl">
            <span className="chip-label">What&apos;s inside</span>
            <h2 className="mt-4 font-display text-[34px] sm:text-[48px] leading-[1.02] tracking-[-0.03em] text-foreground">
              One platform for every WhatsApp workflow.
            </h2>
            <p className="mt-4 text-[15px] text-muted leading-relaxed">
              Built for teams that already run on WhatsApp — with the billing,
              proof capture, and approvals handled for you.
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-6 gap-4 sm:gap-5">
            {/* Card 1 */}
            <div className="md:col-span-4 rounded-2xl border border-[#1c1917]/15 bg-[#fbe0d2] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-1">
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1c1917] bg-[#f27141] text-[#1c1917]">
                  <IconMic />
                </span>
                <h3 className="mt-4 font-display text-2xl tracking-[-0.02em] text-foreground">
                  Voice notes to project briefs
                </h3>
                <p className="mt-2 text-sm text-[#4a3f37] leading-relaxed max-w-md">
                  Clients send rambling voice notes. WARelay transcribes them,
                  asks only the missing scoping questions, and hands you a clean
                  brief ready to quote.
                </p>
              </div>
              <div className="rounded-xl border border-[#1c1917]/15 bg-[#fffaf4] p-4 font-mono text-[12px] space-y-2">
                <div className="flex items-center justify-between text-foreground">
                  <span>brief_041.md</span>
                  <span className="text-[#10762d]">ready</span>
                </div>
                <div className="flex items-center justify-between text-subtle">
                  <span>brief_042.md</span>
                  <span>awaiting reply</span>
                </div>
                <div className="flex items-center justify-between text-subtle">
                  <span>brief_043.md</span>
                  <span>transcribing…</span>
                </div>
              </div>
            </div>

            {/* Card 2 */}
            <div className="md:col-span-2 rounded-2xl border border-[#1c1917]/15 bg-[#fbf0c9] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-1">
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1c1917] bg-[#f6cb3a] text-[#1c1917]">
                  <IconBag />
                </span>
                <h3 className="mt-4 font-display text-2xl tracking-[-0.02em] text-foreground">
                  Checkout in one call
                </h3>
                <p className="mt-2 text-sm text-[#4a3f37] leading-relaxed">
                  Keep your storefront as is. One endpoint calculates totals
                  server-side and returns a clean{" "}
                  <code className="font-mono text-[12px] text-foreground">
                    wa.me
                  </code>{" "}
                  link.
                </p>
              </div>
              <div className="rounded-xl border border-[#1c1917]/15 bg-[#1c1917] p-3.5 font-mono text-[11px] text-[#f0e6da] overflow-x-auto">
                <span className="text-[#8fe0ab]">POST</span> /v1/checkout/session
                <br />
                <span className="text-[#f6cb3a]">→</span> whatsapp_url
              </div>
            </div>

            {/* Card 3 */}
            <div className="md:col-span-2 rounded-2xl border border-[#1c1917]/15 bg-[#e3e7fb] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-1">
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1c1917] bg-[#445bd1] text-[#f7ede1]">
                  <IconChat />
                </span>
                <h3 className="mt-4 font-display text-2xl tracking-[-0.02em] text-foreground">
                  Approve in chat
                </h3>
                <p className="mt-2 text-sm text-[#3d4159] leading-relaxed">
                  Reply{" "}
                  <code className="font-mono text-[11.5px] text-foreground">
                    APPROVE ORD-XXXX
                  </code>{" "}
                  straight from WhatsApp. No dashboard required.
                </p>
              </div>
              <div className="space-y-2 text-[11.5px]">
                <div className="rounded-lg bg-[#fffaf4] border border-[#1c1917]/12 px-3 py-2 font-mono text-foreground">
                  APPROVE ORD-D944
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] text-[#3648b3]">
                  <span>Customer notified</span>
                  <span>✓ Done</span>
                </div>
              </div>
            </div>

            {/* Card 4 */}
            <div className="md:col-span-2 rounded-2xl border border-[#1c1917]/15 bg-[#e6f3ea] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-1">
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1c1917] bg-[#10762d] text-[#f7ede1]">
                  <IconBolt />
                </span>
                <h3 className="mt-4 font-display text-2xl tracking-[-0.02em] text-foreground">
                  Payment proofs, stored
                </h3>
                <p className="mt-2 text-sm text-[#33493a] leading-relaxed">
                  WhatsApp payment screenshots are uploaded to Cloudinary and
                  attached to the order automatically.
                </p>
              </div>
              <div className="rounded-xl border border-[#1c1917]/15 bg-[#fffaf4] p-3.5 flex items-center justify-between font-mono text-[11px]">
                <span className="text-foreground">proof_ORD-D944.jpg</span>
                <span className="text-[#10762d]">attached</span>
              </div>
            </div>

            {/* Card 5 */}
            <div className="md:col-span-2 rounded-2xl border border-[#1c1917]/15 bg-[#fcf6ee] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-1">
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1c1917] bg-[#f7ede1] text-[#1c1917]">
                  <IconGear />
                </span>
                <h3 className="mt-4 font-display text-2xl tracking-[-0.02em] text-foreground">
                  Trial &amp; grace built in
                </h3>
                <p className="mt-2 text-sm text-muted leading-relaxed">
                  Every workspace starts with a 5-day trial plus a 2-day grace
                  period. Reactivate with a payment screenshot in chat.
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10.5px]">
                <span className="px-2 py-1 rounded-md bg-[#fbf0c9] border border-[#e8d38f] text-[#8a5a00]">
                  trial 5d
                </span>
                <span className="px-2 py-1 rounded-md bg-[#fbe0d2] border border-[#eac0ac] text-[#a63c1a]">
                  grace 2d
                </span>
                <span className="px-2 py-1 rounded-md bg-[#e6f3ea] border border-[#bfdcc5] text-[#10762d]">
                  active
                </span>
              </div>
            </div>

            {/* Card 6 */}
            <div className="md:col-span-6 rounded-2xl border border-[#1c1917] bg-[#1c1917] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-[#f7ede1] transition-transform duration-200 hover:-translate-y-1">
              <div className="max-w-xl">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#f7ede1]/25 bg-[#ee80b7] text-[#1c1917]">
                  <IconHome />
                </span>
                <h3 className="mt-4 font-display text-2xl tracking-[-0.02em]">
                  Test it right now
                </h3>
                <p className="mt-2 text-sm text-[#c9baa9] leading-relaxed">
                  Open the dashboard test store, edit a cart, and fire a real
                  checkout session in seconds — no Meta app required.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[#f6cb3a] bg-[#f6cb3a] px-4 py-2.5 font-mono text-[11.5px] font-medium text-[#1c1917] hover:bg-[#ffe28a] transition-colors"
              >
                Open live test store <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-[#1c1917]/15 bg-[#f3e6d7]/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <span className="chip-label">How it works</span>
                <h2 className="mt-4 font-display text-[32px] sm:text-[42px] leading-[1.03] tracking-[-0.03em] text-foreground max-w-lg">
                  Live in three small steps.
                </h2>
              </div>
              <Link href="/docs" className="btn-outline self-start sm:self-auto">
                Read API reference
              </Link>
            </div>

            <div className="grid md:grid-cols-3 gap-8 md:gap-6">
              {[
                {
                  n: "01",
                  title: "Create your workspace",
                  desc: "Sign up and copy your c2s_live_... key. It is shown once and stored hashed.",
                  color: "text-[#e8552d]",
                },
                {
                  n: "02",
                  title: "Connect WhatsApp & store",
                  desc: "Save your WhatsApp number, payment details, and call our checkout endpoint from your cart.",
                  color: "text-[#445bd1]",
                },
                {
                  n: "03",
                  title: "Approve orders in chat",
                  desc: "Customers finish on WhatsApp. Reply APPROVE or REJECT and they get notified automatically.",
                  color: "text-[#10762d]",
                },
              ].map((step) => (
                <div key={step.n} className="border-t-2 border-[#1c1917]/20 pt-5">
                  <span
                    className={`font-display text-4xl tracking-[-0.04em] ${step.color}`}
                  >
                    {step.n}
                  </span>
                  <h3 className="mt-3 text-base font-semibold tracking-tight text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-muted leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Waitlist */}
        <section
          id="waitlist"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 scroll-mt-16"
        >
          <div className="rounded-[28px] border border-[#1c1917]/15 bg-[#ead8c4] p-5 sm:p-10 lg:p-12 grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <span className="chip-label">Founding teams</span>
              <h2 className="mt-4 font-display text-[34px] sm:text-[46px] leading-[1.02] tracking-[-0.03em] text-foreground">
                Lock in your founding spot.
              </h2>
              <p className="mt-4 text-sm text-[#4a3f37] leading-relaxed max-w-sm">
                Early access comes with a 5-day free trial and 50% off for the
                first 20 stores and agencies on WARelay.
              </p>

              <ul className="mt-7 space-y-3 text-sm text-[#3c342d]">
                {[
                  "5-day free trial, no credit card",
                  "50% founding discount for the first 20 teams",
                  "Voice briefs + WhatsApp checkout in one workspace",
                ].map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-4.5 w-4.5 items-center justify-center rounded border border-[#1c1917] bg-[#f6cb3a] text-[10px] font-bold text-[#1c1917]">
                      ✓
                    </span>
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-7 min-w-0">
              {status === "success" ? (
                <div className="rounded-2xl border-2 border-[#1c1917] bg-[#fffaf4] p-6 sm:p-8 shadow-[6px_6px_0_#1c1917]">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#10762d]">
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
                  className="rounded-2xl border-2 border-[#1c1917] bg-[#fffaf4] p-5 sm:p-8 space-y-4 shadow-[6px_6px_0_#1c1917]"
                  noValidate
                >
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="name"
                        className="block text-xs font-medium text-foreground mb-1.5"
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
                        className="w-full px-3 py-2.5 rounded-lg bg-[#f7ede1] border border-[#1c1917]/25 text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-[#1c1917] focus:ring-2 focus:ring-[#f27141]/30 transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email"
                        className="block text-xs font-medium text-foreground mb-1.5"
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
                        className="w-full px-3 py-2.5 rounded-lg bg-[#f7ede1] border border-[#1c1917]/25 text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-[#1c1917] focus:ring-2 focus:ring-[#f27141]/30 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="whatsapp"
                        className="block text-xs font-medium text-foreground mb-1.5"
                      >
                        WhatsApp{" "}
                        <span className="text-subtle">(optional)</span>
                      </label>
                      <input
                        id="whatsapp"
                        type="tel"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+923001234567"
                        className="w-full px-3 py-2.5 rounded-lg bg-[#f7ede1] border border-[#1c1917]/25 text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-[#1c1917] focus:ring-2 focus:ring-[#f27141]/30 transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="business-type"
                        className="block text-xs font-medium text-foreground mb-1.5"
                      >
                        Primary workflow
                      </label>
                      <select
                        id="business-type"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#f7ede1] border border-[#1c1917]/25 text-sm text-foreground focus:outline-none focus:border-[#1c1917] focus:ring-2 focus:ring-[#f27141]/30 transition-colors"
                      >
                        <option value="agency">Agency (Voice Briefs)</option>
                        <option value="ecommerce">
                          Store (WhatsApp Checkout)
                        </option>
                        <option value="freelancer">
                          Freelancer / Solo Dev
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                    <button
                      type="submit"
                      disabled={status === "loading"}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-md bg-[#1c1917] hover:bg-[#2e2925] disabled:opacity-60 text-[#f7ede1] text-sm font-medium transition-colors cursor-pointer"
                    >
                      {status === "loading"
                        ? "Submitting..."
                        : "Join waitlist →"}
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
                          ? "text-[#8a5a00]"
                          : "text-[#b43428]"
                      }`}
                    >
                      {message}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1c1917]/15 bg-[#f3e6d7]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="lg:col-span-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-[22px] font-semibold tracking-[-0.02em] text-foreground font-display"
              >
                <LogoMark className="h-5 w-5 text-foreground" />
                <span>WARelay</span>
              </Link>
              <p className="mt-3 text-sm text-muted leading-relaxed max-w-xs">
                One WhatsApp relay for client briefs and tracked store orders.
              </p>
            </div>
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-subtle">
                Product
              </p>
              <div className="mt-3 flex flex-col gap-2 text-sm text-muted">
                <a href="#workflows" className="hover:text-foreground transition-colors">
                  Workflows
                </a>
                <Link href="/dashboard" className="hover:text-foreground transition-colors">
                  Live demo
                </Link>
                <Link href="/docs" className="hover:text-foreground transition-colors">
                  Documentation
                </Link>
              </div>
            </div>
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-subtle">
                Company
              </p>
              <div className="mt-3 flex flex-col gap-2 text-sm text-muted">
                <Link href="/privacy" className="hover:text-foreground transition-colors">
                  Privacy
                </Link>
                <Link href="/terms" className="hover:text-foreground transition-colors">
                  Terms
                </Link>
                <Link href="/login" className="hover:text-foreground transition-colors">
                  Log in
                </Link>
              </div>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-[#1c1917]/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-subtle">
            <span>© 2027 WARelay. All rights reserved.</span>
            <span className="font-mono text-[10.5px]">
              Built for WhatsApp-first teams
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
