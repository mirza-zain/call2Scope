"use client";

import React, { useState } from "react";
import Link from "next/link";
import { copyToClipboard } from "@/lib/api";

const API_BASE = "https://call2scope.onrender.com";

const SNIPPETS = {
  js: {
    label: "JavaScript / Next.js",
    filename: "checkout.js",
    code: `const res = await fetch("${API_BASE}/v1/checkout/session", {
  method: "POST",
  headers: {
    "Authorization": "Bearer c2s_live_YOUR_API_KEY",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    external_order_id: "SHOP-101",
    currency: "PKR",
    customer_note: "Call before delivery",
    items: [
      { sku: "BW-CRM", name: "Cream Crochet Kufi", qty: 2, unit_price: 2500 },
      { sku: "BW-BLK", name: "Obsidian Crochet Kufi", qty: 1, unit_price: 2500 }
    ]
  })
});

const data = await res.json();
if (!res.ok) throw new Error(data.detail || "Checkout failed");

// Redirect customer straight into WhatsApp:
window.location.href = data.whatsapp_url;`,
  },
  html: {
    label: "HTML / Vanilla JS",
    filename: "button.html",
    code: `<button id="wa-checkout-btn">Order on WhatsApp</button>

<script>
  document.getElementById("wa-checkout-btn").addEventListener("click", async () => {
    const res = await fetch("${API_BASE}/v1/checkout/session", {
      method: "POST",
      headers: {
        "Authorization": "Bearer c2s_live_YOUR_API_KEY",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        currency: "PKR",
        items: [
          { sku: "BW-CRM", name: "Cream Crochet Kufi", qty: 2, unit_price: 2500 }
        ]
      })
    });
    const data = await res.json();
    if (data.whatsapp_url) window.location.href = data.whatsapp_url;
  });
</script>`,
  },
  curl: {
    label: "cURL",
    filename: "terminal",
    code: `curl -X POST "${API_BASE}/v1/checkout/session" \\
  -H "Authorization: Bearer c2s_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "external_order_id": "SHOP-101",
    "currency": "PKR",
    "customer_note": "Call before delivery",
    "items": [
      { "sku": "BW-CRM", "name": "Cream Crochet Kufi", "qty": 2, "unit_price": 2500 },
      { "sku": "BW-BLK", "name": "Obsidian Crochet Kufi", "qty": 1, "unit_price": 2500 }
    ]
  }'`,
  },
  python: {
    label: "Python (requests)",
    filename: "checkout.py",
    code: `import requests

res = requests.post(
    "${API_BASE}/v1/checkout/session",
    headers={
        "Authorization": "Bearer c2s_live_YOUR_API_KEY",
        "Content-Type": "application/json",
    },
    json={
        "external_order_id": "SHOP-101",
        "currency": "PKR",
        "customer_note": "Call before delivery",
        "items": [
            {"sku": "BW-CRM", "name": "Cream Crochet Kufi", "qty": 2, "unit_price": 2500},
            {"sku": "BW-BLK", "name": "Obsidian Crochet Kufi", "qty": 1, "unit_price": 2500},
        ],
    },
    timeout=10,
)
res.raise_for_status()
data = res.json()
print("Order:", data["order_code"], "Redirect:", data["whatsapp_url"])`,
  },
} as const;

type SnippetKey = keyof typeof SNIPPETS;

const SAMPLE_RESPONSE = `{
  "session_id": "cs_03d45464",
  "order_code": "ORD-D944",
  "subtotal": 7500,
  "currency": "PKR",
  "payment_mode": "manual_ss",
  "status": "awaiting_whatsapp",
  "whatsapp_url": "https://wa.me/923001234567?text=Hi%20Breeze%20Weave!%20I%20want%20to%20complete%20order%20ORD-D944"
}`;

const REQUEST_FIELDS = [
  {
    field: "items",
    type: "array (required)",
    desc: "List of cart items. Each item needs sku (string), name (string), qty (> 0), and unit_price (>= 0). Subtotals are always computed server-side.",
  },
  {
    field: "currency",
    type: "string",
    desc: '3-letter currency code such as "PKR" or "USD". Defaults to "PKR".',
  },
  {
    field: "external_order_id",
    type: "string (optional)",
    desc: "Your own storefront order ID for reconciliation (e.g. SHOP-101).",
  },
  {
    field: "customer_note",
    type: "string (optional)",
    desc: "Optional delivery instructions or note attached to the session.",
  },
  {
    field: "payment_url",
    type: "string (optional)",
    desc: "Hosted payment link sent to the customer when payment_mode is 'payment_link'.",
  },
];

const ERROR_CODES = [
  {
    code: "400",
    color: "text-[#8a5a00]",
    desc: "Missing items or your tenant whatsapp_number is not configured in Settings yet.",
  },
  {
    code: "401",
    color: "text-[#8a5a00]",
    desc: "Missing or invalid Authorization: Bearer c2s_live_... header.",
  },
  {
    code: "402",
    color: "text-[#b45309]",
    desc: "5-day free trial ended. Send your payment screenshot to activate — currently 50% off for your first month.",
  },
  {
    code: "403",
    color: "text-[#b43428]",
    desc: "Account suspended or invalid Meta webhook signature.",
  },
  {
    code: "422",
    color: "text-[#b43428]",
    desc: "Validation error — check item qty (> 0), unit_price (>= 0), and JSON types.",
  },
];

const FAQ_ITEMS = [
  {
    q: "My webhook returns 404 or events never arrive",
    a: "Make sure the Callback URL in Meta Developers ends with /webhook (for example: https://call2scope.onrender.com/webhook). Without the /webhook path, Meta sends events to a 404 and silently drops them.",
  },
  {
    q: "Verification passes, but incoming messages do nothing",
    a: "Inside Meta Developers → WhatsApp → Configuration → Webhook fields, explicitly subscribe to the 'messages' field. Without subscribing to 'messages', test numbers never receive inbound payloads.",
  },
  {
    q: "Getting 401 Invalid API key",
    a: "Check that your header is exactly Authorization: Bearer c2s_live_... with no extra quotes or spaces. API keys are hashed with SHA-256 on creation—if you lost yours, rotate a fresh key under Dashboard → Settings.",
  },
  {
    q: "Order reply doesn't show bank/payment details",
    a: "Open Dashboard → Settings and fill in Payment Details (for example your bank name, account title, and IBAN). If left blank, WARelay gracefully prompts the customer for their delivery address instead of printing empty instructions.",
  },
];

const NAV_ITEMS = [
  { id: "quickstart", label: "Quickstart" },
  { id: "snippets", label: "Code snippets" },
  { id: "checkout-api", label: "Checkout API" },
  { id: "orders-api", label: "Orders & approvals" },
  { id: "webhook-flow", label: "WhatsApp flow" },
  { id: "voice-agent", label: "Voice brief mode" },
  { id: "faq", label: "Troubleshooting FAQ" },
];

function CodeBox({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="rounded-lg bg-[#0d0c0b] border border-[#2a2622] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-white/5">
        <span className="font-mono text-[11px] text-[#b8aa9b]">{label}</span>
        <button
          type="button"
          onClick={async () => {
            const ok = await copyToClipboard(code);
            if (ok) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }
          }}
          className="text-[11px] font-mono text-[#e5ad3a] hover:text-[#f0c76a] transition-colors cursor-pointer"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-3.5 sm:p-4 text-[11.5px] sm:text-[13px] font-mono text-[#ecebe6] overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function DocsManualPage() {
  const [snippetTab, setSnippetTab] = useState<SnippetKey>("js");

  return (
    <div className="min-h-screen bg-background text-foreground font-sans overflow-x-clip">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md border-b border-border/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground"
          >
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span>WARelay</span>
          </Link>

          <nav className="flex items-center gap-4 sm:gap-6 text-sm">
            <Link
              href="/docs"
              className="text-foreground font-medium underline underline-offset-4 decoration-accent"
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
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid lg:grid-cols-12 gap-10 lg:gap-12">
        {/* Sticky left index */}
        <aside className="lg:col-span-3 min-w-0">
          <nav className="lg:sticky lg:top-20 flex lg:flex-col gap-4 lg:gap-2.5 overflow-x-auto pb-3 lg:pb-0 border-b lg:border-b-0 border-border text-sm">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="text-muted hover:text-foreground whitespace-nowrap transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* Manual Content */}
        <div className="lg:col-span-9 min-w-0">
          {/* Intro */}
          <div className="pb-10 border-b border-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-[30px] sm:text-[38px] font-semibold tracking-[-0.03em] leading-[1.1] text-foreground">
                Integration Manual
              </h1>
              <p className="mt-3 text-[15px] text-muted leading-relaxed max-w-xl">
                Connect your store to tracked WhatsApp orders in 5 minutes—no
                checkout rewrite required.
              </p>
            </div>
            <Link
              href="/dashboard?tab=quickstart#test"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-ink text-xs font-medium shrink-0 transition-colors"
            >
              <span>Try live test checkout</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {/* Quickstart */}
          <section
            id="quickstart"
            className="py-10 border-b border-border space-y-5 scroll-mt-20"
          >
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Quickstart (5-minute setup)
            </h2>
            <ol className="divide-y divide-border border-t border-b border-border">
              {[
                {
                  step: "1",
                  title: "Sign up & copy your c2s_live_... key",
                  desc: "Create a workspace at /signup. Your live API key is shown once—copy and store it safely in your server environment.",
                },
                {
                  step: "2",
                  title: "Save WhatsApp number & payment details",
                  desc: "Open Dashboard → Settings to enter your store WhatsApp number, owner alert number, and bank/payment instructions.",
                },
                {
                  step: "3",
                  title: "Add 1 fetch() call to your checkout button",
                  desc: "POST the customer's cart JSON to /v1/checkout/session and redirect the browser to the returned whatsapp_url.",
                },
              ].map((item) => (
                <li
                  key={item.step}
                  className="py-4 grid sm:grid-cols-12 gap-2 items-baseline"
                >
                  <span className="sm:col-span-5 text-sm font-medium text-foreground">
                    <span className="font-mono text-xs text-accent mr-2.5">
                      0{item.step}
                    </span>
                    {item.title}
                  </span>
                  <p className="sm:col-span-7 text-sm text-muted leading-relaxed">
                    {item.desc}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          {/* Copy-paste snippets */}
          <section
            id="snippets"
            className="py-10 border-b border-border space-y-5 scroll-mt-20"
          >
            <div className="space-y-3">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Copy-paste snippets
              </h2>
              <div className="flex items-center gap-4 text-xs font-mono overflow-x-auto pb-1">
                {(Object.keys(SNIPPETS) as SnippetKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSnippetTab(key)}
                    className={`pb-1.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                      snippetTab === key
                        ? "border-accent text-foreground font-medium"
                        : "border-transparent text-subtle hover:text-foreground"
                    }`}
                  >
                    {SNIPPETS[key].label}
                  </button>
                ))}
              </div>
            </div>

            <CodeBox
              label={SNIPPETS[snippetTab].filename}
              code={SNIPPETS[snippetTab].code}
            />
          </section>

          {/* Checkout API Reference */}
          <section
            id="checkout-api"
            className="py-10 border-b border-border space-y-6 scroll-mt-20"
          >
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Create Checkout Session
              </h2>
              <p className="mt-1.5 font-mono text-xs text-muted">
                <span className="text-accent font-medium">POST</span>{" "}
                {API_BASE}/v1/checkout/session
              </p>
              <p className="mt-2 text-sm text-muted">
                Header:{" "}
                <code className="font-mono text-xs text-foreground">
                  Authorization: Bearer c2s_live_...
                </code>
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-t border-b border-border">
                <tbody className="divide-y divide-border">
                  {REQUEST_FIELDS.map((row) => (
                    <tr key={row.field} className="align-top">
                      <td className="py-3 pr-4 font-mono text-xs text-foreground whitespace-nowrap">
                        {row.field}
                      </td>
                      <td className="py-3 pr-4 font-mono text-[11px] text-subtle whitespace-nowrap">
                        {row.type}
                      </td>
                      <td className="py-3 text-muted leading-relaxed">
                        {row.desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">
                Sample Response · 200 OK
              </p>
              <CodeBox label="response.json" code={SAMPLE_RESPONSE} />
            </div>

            <div className="space-y-2 pt-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">
                Common Error Codes
              </p>
              <table className="w-full text-sm text-left border-t border-b border-border">
                <tbody className="divide-y divide-border">
                  {ERROR_CODES.map((row) => (
                    <tr key={row.code}>
                      <td
                        className={`py-3 pr-6 font-mono text-xs font-medium w-16 align-top ${row.color}`}
                      >
                        {row.code}
                      </td>
                      <td className="py-3 text-muted leading-relaxed">
                        {row.desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Orders & Approvals API */}
          <section
            id="orders-api"
            className="py-10 border-b border-border space-y-5 scroll-mt-20"
          >
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Orders &amp; approvals
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Protected by your workspace JWT session (cookie or{" "}
                <code className="font-mono text-xs text-foreground">
                  Authorization: Bearer &lt;JWT&gt;
                </code>
                ). Always strictly scoped to your account.
              </p>
            </div>

            <div className="divide-y divide-border border-t border-b border-border">
              <div className="py-4 grid sm:grid-cols-12 gap-2 items-baseline">
                <code className="sm:col-span-6 font-mono text-xs text-foreground">
                  <span className="text-accent mr-2">GET</span>/v1/orders
                </code>
                <p className="sm:col-span-6 text-sm text-muted">
                  Lists your latest orders including items, subtotal, delivery
                  address, payment proof reference, and status.
                </p>
              </div>
              <div className="py-4 grid sm:grid-cols-12 gap-2 items-baseline">
                <code className="sm:col-span-6 font-mono text-xs text-foreground">
                  <span className="text-accent mr-2">POST</span>
                  /v1/checkout/sessions/&#123;order_code&#125;/approve
                </code>
                <p className="sm:col-span-6 text-sm text-muted">
                  Marks the order as confirmed and sends a WhatsApp confirmation
                  to the customer.
                </p>
              </div>
              <div className="py-4 grid sm:grid-cols-12 gap-2 items-baseline">
                <code className="sm:col-span-6 font-mono text-xs text-foreground">
                  <span className="text-[#b43428] mr-2">POST</span>
                  /v1/checkout/sessions/&#123;order_code&#125;/reject
                </code>
                <p className="sm:col-span-6 text-sm text-muted">
                  Marks the order as rejected and notifies the customer to
                  contact support.
                </p>
              </div>
            </div>
          </section>

          {/* WhatsApp Webhook Flow */}
          <section
            id="webhook-flow"
            className="py-10 border-b border-border space-y-5 scroll-mt-20"
          >
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              How the WhatsApp webhook flow works
            </h2>
            <ol className="divide-y divide-border border-t border-b border-border">
              {[
                {
                  label: "1. Customer opens wa.me link",
                  detail:
                    "Pre-filled message includes the unique order code (e.g. ORD-D944). WARelay binds their phone number, keeps the order awaiting payment, and replies with totals + payment details. The owner is told to wait for proof.",
                },
                {
                  label: "2. Customer replies with address or screenshot",
                  detail:
                    "No order code needed for follow-up replies. Text messages and image captions are saved as the delivery address; images are stored as payment_proof and trigger an owner approval alert.",
                },
                {
                  label: "3. Owner approves or rejects",
                  detail:
                    "After proof arrives for manual payments, click Approve/Reject in the Dashboard OR reply APPROVE ORD-D944 / REJECT ORD-D944 straight from WhatsApp. Manual orders cannot be approved before proof is received. The customer is notified automatically.",
                },
              ].map((step) => (
                <li
                  key={step.label}
                  className="py-4 grid sm:grid-cols-12 gap-2 items-baseline"
                >
                  <span className="sm:col-span-4 text-sm font-medium text-foreground">
                    {step.label}
                  </span>
                  <p className="sm:col-span-8 text-sm text-muted leading-relaxed">
                    {step.detail}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          {/* Voice Brief Workflow */}
          <section
            id="voice-agent"
            className="py-10 border-b border-border space-y-5 scroll-mt-20"
          >
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Voice brief mode
            </h2>
            <ol className="list-decimal pl-5 space-y-3 text-sm text-muted leading-relaxed">
              <li>
                Apply <code className="font-mono text-foreground">backend/migrations/002_voice_agent.sql</code>{" "}
                to your PostgreSQL database and configure{" "}
                <code className="font-mono text-foreground">GROQ_API_KEY</code>{" "}
                on the backend deployment.
              </li>
              <li>
                In Dashboard → Settings, choose{" "}
                <strong className="text-foreground">Voice notes and project briefs</strong>.
                Configure the Meta Phone Number ID, WhatsApp business number,
                and owner alert number. The Meta webhook must be subscribed to
                WhatsApp message events.
              </li>
              <li>
                Send a voice note or text message to the connected business
                number. The assistant asks for missing project details; once
                goal, type, features, timeline, and budget are collected, it
                sends the brief to the owner and saves it in Dashboard → Voice
                briefs.
              </li>
            </ol>
          </section>

          {/* Troubleshooting FAQ */}
          <section id="faq" className="pt-10 space-y-5 scroll-mt-20">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Troubleshooting FAQ
            </h2>
            <div className="divide-y divide-border border-t border-b border-border">
              {FAQ_ITEMS.map((item) => (
                <div key={item.q} className="py-4 space-y-1.5">
                  <h3 className="text-sm font-medium text-foreground">
                    {item.q}
                  </h3>
                  <p className="text-sm text-muted leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 sm:px-6 py-8 border-t border-border/80 flex items-center justify-between text-xs text-subtle">
        <span>WARelay</span>
        <div className="flex items-center gap-5">
          <Link href="/privacy" className="hover:text-foreground transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-foreground transition-colors">
            Terms
          </Link>
          <Link href="/" className="hover:text-foreground transition-colors">
            Home
          </Link>
        </div>
      </footer>
    </div>
  );
}
