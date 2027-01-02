"use client";

import React, { useState } from "react";
import Link from "next/link";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const FETCH_SNIPPET = `const res = await fetch("${API_BASE}/v1/checkout/session", {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_API_KEY",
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
window.location.href = data.whatsapp_url;`;

const CURL_SNIPPET = `curl -X POST "${API_BASE}/v1/checkout/session" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "external_order_id": "SHOP-101",
    "currency": "PKR",
    "customer_note": "Call before delivery",
    "items": [
      { "sku": "BW-CRM", "name": "Cream Crochet Kufi", "qty": 2, "unit_price": 2500 }
    ]
  }'`;

const SAMPLE_RESPONSE = `{
  "session_id": "cs_03d45464",
  "order_code": "ORD-D944",
  "subtotal": 7500,
  "currency": "PKR",
  "status": "awaiting_whatsapp",
  "whatsapp_url": "https://wa.me/15556691090?text=Hi%20Breeze%20Weave!%20I%20want%20to%20complete%20order%20ORD-D944"
}`;

const NAV_ITEMS = [
  { id: "session", label: "Checkout session" },
  { id: "commands", label: "WhatsApp commands" },
  { id: "status-codes", label: "Status codes" },
  { id: "meta-setup", label: "Meta setup" },
];

const STATUS_CODES = [
  {
    code: "200",
    color: "text-accent",
    meaning: "Session created or command processed.",
  },
  {
    code: "401",
    color: "text-[#8a5a00]",
    meaning: "Missing or invalid Authorization: Bearer <API_KEY> header.",
  },
  {
    code: "402",
    color: "text-[#b45309]",
    meaning:
      "5-day free trial ended. Send your payment screenshot to activate — currently 50% off for your first month.",
  },
  {
    code: "403",
    color: "text-[#b43428]",
    meaning: "API access suspended due to unpaid balance.",
  },
];

const META_CHECKLIST = [
  {
    title: "Exact legal business name match",
    desc: "Legal name, address, and phone number must match word-for-word across verification documents and your website footer.",
  },
  {
    title: "Live website with contact info",
    desc: "Domain should be live with visible business contact details and a matching domain email.",
  },
  {
    title: "Public Privacy Policy URL",
    desc: "Meta requires an accessible Privacy Policy page before approving your WhatsApp Business account.",
  },
  {
    title: "Append /webhook to Callback URL",
    desc: "Include /webhook at the end of your callback URL in Meta Developers so events aren't dropped with a 404.",
  },
  {
    title: "Subscribe to messages",
    desc: "In Meta Webhook settings, explicitly toggle on the 'messages' field or incoming messages will never arrive.",
  },
];

function CodeBlock({
  label,
  code,
}: {
  label: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = code;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="rounded-lg bg-[#0d0c0b] border border-[#2a2622] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-white/5">
        <span className="font-mono text-[11px] text-[#b8aa9b]">{label}</span>
        <button
          type="button"
          onClick={handleCopy}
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

export default function DocsPage() {
  const [tab, setTab] = useState<"fetch" | "curl">("fetch");

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Header */}
      <header className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between border-b border-border/80">
        <Link
          href="/"
          className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground"
        >
          <span className="h-2 w-2 rounded-full bg-accent" />
          <span>WARelay</span>
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6 text-sm">
          <Link
            href="/doc"
            className="text-foreground font-medium underline underline-offset-4 decoration-accent"
          >
            Docs
          </Link>
          <Link
            href="/#waitlist"
            className="text-muted hover:text-foreground transition-colors"
          >
            Waitlist
          </Link>
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 lg:py-16 grid lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Sticky left index */}
        <aside className="lg:col-span-3 min-w-0">
          <nav className="lg:sticky lg:top-10 flex lg:flex-col gap-4 lg:gap-2.5 overflow-x-auto pb-3 lg:pb-0 border-b lg:border-b-0 border-border text-sm">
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

        {/* Documentation content */}
        <div className="lg:col-span-9 min-w-0">
          {/* Title */}
          <div className="pb-8 sm:pb-10 border-b border-border">
            <h1 className="text-[28px] sm:text-[34px] lg:text-[38px] font-semibold tracking-[-0.03em] leading-[1.1] text-foreground">
              API Reference
            </h1>
            <p className="mt-3 text-[15px] text-muted leading-relaxed max-w-xl">
              Keep your existing storefront cart. Call one endpoint on checkout,
              redirect to the returned{" "}
              <code className="font-mono text-[13px] text-foreground">
                wa.me
              </code>{" "}
              link, and confirm orders from WhatsApp. Totals are calculated
              server-side.
            </p>
          </div>

          {/* 01 Checkout session */}
          <section
            id="session"
            className="py-10 border-b border-border space-y-5 scroll-mt-8"
          >
            <div className="flex items-end justify-between flex-wrap gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  Checkout session
                </h2>
                <p className="mt-1 font-mono text-[12px] text-muted">
                  <span className="text-accent font-medium">POST</span>{" "}
                  /v1/checkout/session
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setTab("fetch")}
                  className={`pb-1 border-b transition-colors cursor-pointer ${
                    tab === "fetch"
                      ? "border-accent text-foreground font-medium"
                      : "border-transparent text-subtle hover:text-foreground"
                  }`}
                >
                  JavaScript
                </button>
                <button
                  type="button"
                  onClick={() => setTab("curl")}
                  className={`pb-1 border-b transition-colors cursor-pointer ${
                    tab === "curl"
                      ? "border-accent text-foreground font-medium"
                      : "border-transparent text-subtle hover:text-foreground"
                  }`}
                >
                  cURL
                </button>
              </div>
            </div>

            {tab === "fetch" ? (
              <CodeBlock label="checkout.js" code={FETCH_SNIPPET} />
            ) : (
              <CodeBlock label="terminal" code={CURL_SNIPPET} />
            )}

            <div className="space-y-2 pt-1">
              <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">
                Response · 200 OK
              </p>
              <CodeBlock label="response.json" code={SAMPLE_RESPONSE} />
            </div>
          </section>

          {/* 02 WhatsApp commands */}
          <section
            id="commands"
            className="py-10 border-b border-border space-y-5 scroll-mt-8"
          >
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                WhatsApp commands
              </h2>
              <p className="mt-1.5 text-sm text-muted leading-relaxed max-w-xl">
                When a customer messages their{" "}
                <code className="font-mono text-[12px] text-foreground">
                  ORD-XXXX
                </code>{" "}
                code, your registered{" "}
                <code className="font-mono text-[12px] text-foreground">
                  owner_whatsapp
                </code>{" "}
                number gets an order summary. For manual screenshot payments,
                approve only after the payment proof arrives. Reply directly in
                the chat:
              </p>
            </div>

            <div className="divide-y divide-border border-t border-b border-border">
              <div className="py-4 grid sm:grid-cols-12 gap-2 items-baseline">
                <code className="sm:col-span-4 font-mono text-[13px] font-medium text-accent">
                  APPROVE ORD-D944
                </code>
                <p className="sm:col-span-8 text-sm text-muted">
                  Marks the order as <code className="font-mono text-[12px] text-foreground">confirmed</code> in Postgres and notifies the customer.
                </p>
              </div>
              <div className="py-4 grid sm:grid-cols-12 gap-2 items-baseline">
                <code className="sm:col-span-4 font-mono text-[13px] font-medium text-[#b43428]">
                  REJECT ORD-D944
                </code>
                <p className="sm:col-span-8 text-sm text-muted">
                  Marks the order as <code className="font-mono text-[12px] text-foreground">rejected</code> and tells the customer to contact support.
                </p>
              </div>
            </div>
          </section>

          {/* 03 Status codes */}
          <section
            id="status-codes"
            className="py-10 border-b border-border space-y-5 scroll-mt-8"
          >
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Status codes
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-t border-b border-border">
                <tbody className="divide-y divide-border">
                  {STATUS_CODES.map((row) => (
                    <tr key={row.code}>
                      <td className={`py-3.5 pr-6 font-mono text-[13px] font-medium w-20 align-top ${row.color}`}>
                        {row.code}
                      </td>
                      <td className="py-3.5 text-muted leading-relaxed">
                        {row.meaning}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 04 Meta setup */}
          <section id="meta-setup" className="pt-10 space-y-5 scroll-mt-8">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Meta setup checklist
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Five checks that prevent most Meta Business Verification
                rejections and silent webhook failures:
              </p>
            </div>

            <ol className="divide-y divide-border border-t border-b border-border">
              {META_CHECKLIST.map((item, idx) => (
                <li
                  key={item.title}
                  className="py-4 grid sm:grid-cols-12 gap-2 items-baseline"
                >
                  <span className="sm:col-span-4 text-sm font-medium text-foreground">
                    <span className="font-mono text-xs text-subtle mr-2.5">
                      {idx + 1}.
                    </span>
                    {item.title}
                  </span>
                  <p className="sm:col-span-8 text-sm text-muted leading-relaxed">
                    {item.desc}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 sm:px-6 py-8 border-t border-border/80 flex items-center justify-between text-xs text-subtle">
        <span>WARelay</span>
        <Link href="/" className="hover:text-foreground transition-colors">
          Home
        </Link>
      </footer>
    </div>
  );
}
