"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  apiFetch,
  clearOneTimeApiKey,
  clearStoredToken,
  copyToClipboard,
  formatApiError,
  getApiBase,
  getOneTimeApiKey,
  type OrderRecord,
  type TenantSettings,
} from "@/lib/api";

type Tab = "orders" | "settings" | "quickstart";

const BOOKING_URL =
  process.env.NEXT_PUBLIC_BOOKING_URL || "https://cal.com";

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-accent-soft text-accent border-[#233d33]",
  under_review: "bg-[#252013] text-[#dfb76c] border-[#3d341d]",
  awaiting_whatsapp: "bg-surface-elevated text-muted border-border",
  rejected: "bg-[#281614] text-[#e58577] border-[#42231f]",
};

export default function DashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("orders");
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [settings, setSettings] = useState<TenantSettings | null>(null);
  const [oneTimeKey, setOneTimeKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [quickstartLang, setQuickstartLang] = useState<"js" | "curl">("js");

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsErr, setSettingsErr] = useState("");
  const [rotatingKey, setRotatingKey] = useState(false);
  const [actionOrder, setActionOrder] = useState<string | null>(null);
  const [metaBanner, setMetaBanner] = useState("");

  // Editable settings state
  const [businessName, setBusinessName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [ownerWaNumber, setOwnerWaNumber] = useState("");
  const [metaPhoneId, setMetaPhoneId] = useState("");
  const [metaWabaId, setMetaWabaId] = useState("");
  const [paymentMode, setPaymentMode] = useState<"manual_ss" | "payment_link">(
    "manual_ss"
  );
  const [paymentDetails, setPaymentDetails] = useState("");

  const applySettingsToForm = useCallback((s: TenantSettings) => {
    setSettings(s);
    setBusinessName(s.business_name || "");
    setWhatsappNumber(s.whatsapp_number || "");
    setOwnerWaNumber(s.owner_whatsapp_number || "");
    setMetaPhoneId(s.meta_phone_number_id || "");
    setMetaWabaId(s.meta_waba_id || "");
    setPaymentMode(s.payment_mode === "payment_link" ? "payment_link" : "manual_ss");
    setPaymentDetails(s.payment_details || "");
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const [settingsRes, ordersRes] = await Promise.all([
        apiFetch("/v1/tenant/settings"),
        apiFetch("/v1/orders"),
      ]);

      if (settingsRes.status === 401 || ordersRes.status === 401) {
        clearStoredToken();
        router.replace("/login");
        return;
      }

      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        if (sData?.settings) applySettingsToForm(sData.settings);
      }

      if (ordersRes.ok) {
        const oData = await ordersRes.json();
        setOrders(oData?.orders || []);
      }

      const params = new URLSearchParams(window.location.search);
      const requestedTab = params.get("tab");
      if (
        requestedTab === "orders" ||
        requestedTab === "settings" ||
        requestedTab === "quickstart"
      ) {
        setTab(requestedTab);
      }
      const freshKey = getOneTimeApiKey();
      if (freshKey) {
        setOneTimeKey(freshKey);
      }
    } finally {
      setLoading(false);
    }
  }, [applySettingsToForm, router]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleRefreshOrders() {
    const res = await apiFetch("/v1/orders");
    if (res.ok) {
      const data = await res.json();
      setOrders(data?.orders || []);
    }
  }

  async function handleOrderAction(
    orderCode: string,
    action: "approve" | "reject"
  ) {
    setActionOrder(orderCode);
    try {
      const res = await apiFetch(
        `/v1/checkout/sessions/${encodeURIComponent(orderCode)}/${action}`,
        { method: "POST" }
      );
      if (res.ok) {
        await handleRefreshOrders();
      }
    } finally {
      setActionOrder(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg("");
    setSettingsErr("");

    try {
      const res = await apiFetch("/v1/tenant/settings", {
        method: "PUT",
        body: JSON.stringify({
          business_name: businessName.trim(),
          whatsapp_number: whatsappNumber.trim() || null,
          owner_whatsapp_number: ownerWaNumber.trim() || null,
          meta_phone_number_id: metaPhoneId.trim() || null,
          meta_waba_id: metaWabaId.trim() || null,
          payment_mode: paymentMode,
          payment_details: paymentDetails.trim() || null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSettingsErr(formatApiError(data?.detail));
        return;
      }
      if (data?.settings) applySettingsToForm(data.settings);
      setSettingsMsg("Settings saved.");
    } catch {
      setSettingsErr("Could not save settings. Please try again.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRotateKey() {
    setRotatingKey(true);
    setSettingsErr("");
    try {
      const res = await apiFetch("/v1/tenant/api-key/rotate", {
        method: "POST",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSettingsErr(formatApiError(data?.detail));
        return;
      }
      if (data?.api_key) {
        setOneTimeKey(data.api_key);
      }
      if (settings && data?.api_key_prefix) {
        setSettings({ ...settings, api_key_prefix: data.api_key_prefix });
      }
      setSettingsMsg("New API key generated. Copy it now—it won't be shown again.");
    } catch {
      setSettingsErr("Could not rotate API key.");
    } finally {
      setRotatingKey(false);
    }
  }

  async function handleLogout() {
    await apiFetch("/v1/auth/logout", { method: "POST" }).catch(() => null);
    clearStoredToken();
    clearOneTimeApiKey();
    router.push("/login");
  }

  const displayApiKey = oneTimeKey || "YOUR_API_KEY";
  const apiBase = getApiBase();

  const jsSnippet = `const res = await fetch("${apiBase}/v1/checkout/session", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${displayApiKey}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    external_order_id: "SHOP-101",
    currency: "PKR",
    customer_note: "Call before delivery",
    items: [
      { sku: "ITEM-1", name: "Sample Product", qty: 1, unit_price: 2500 }
    ]
  })
});

const data = await res.json();
window.location.href = data.whatsapp_url;`;

  const curlSnippet = `curl -X POST "${apiBase}/v1/checkout/session" \\
  -H "Authorization: Bearer ${displayApiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "external_order_id": "SHOP-101",
    "currency": "PKR",
    "items": [
      { "sku": "ITEM-1", "name": "Sample Product", "qty": 1, "unit_price": 2500 }
    ]
  }'`;

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-muted flex items-center justify-center text-sm font-mono">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans overflow-x-clip">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md border-b border-border/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground shrink-0"
            >
              <span className="h-2 w-2 rounded-full bg-accent" />
              <span>WARelay</span>
            </Link>
            {settings?.business_name && (
              <span className="hidden sm:inline text-xs text-subtle truncate">
                / {settings.business_name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 text-sm shrink-0">
            <Link
              href="/doc"
              className="text-muted hover:text-foreground transition-colors"
            >
              Docs
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="text-muted hover:text-foreground transition-colors cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Tab Navigation */}
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border pb-3 mb-8">
          <div className="flex items-center gap-6 text-sm">
            {(
              [
                { id: "orders", label: "Orders" },
                { id: "settings", label: "Settings" },
                { id: "quickstart", label: "Quickstart" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`pb-3 -mb-[13px] border-b-2 transition-colors cursor-pointer ${
                  tab === item.id
                    ? "border-accent text-foreground font-medium"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {settings && (
            <span className="font-mono text-[11px] text-subtle">
              Plan: {settings.plan_status} · {settings.discount_pct}% founding
              discount
            </span>
          )}
        </div>

        {/* One-time API Key Banner */}
        {oneTimeKey && (
          <div className="mb-8 rounded-xl border border-[#233d33] bg-accent-soft p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-mono uppercase tracking-wider text-accent">
                Save your API key now
              </p>
              <p className="mt-1 font-mono text-xs sm:text-sm text-foreground break-all">
                {oneTimeKey}
              </p>
              <p className="mt-1 text-xs text-muted">
                This plaintext key is only shown once. We store a SHA-256 hash.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(oneTimeKey);
                  if (ok) {
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 1800);
                  }
                }}
                className="px-3.5 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-ink text-xs font-medium cursor-pointer"
              >
                {copiedKey ? "Copied" : "Copy key"}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearOneTimeApiKey();
                  setOneTimeKey(null);
                }}
                className="text-xs text-muted hover:text-foreground cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: ORDERS */}
        {tab === "orders" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  Orders
                </h1>
                <p className="text-sm text-muted mt-0.5">
                  Tracked WhatsApp checkout sessions scoped to your account.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRefreshOrders}
                className="px-3.5 py-1.5 rounded-md border border-border hover:border-accent text-xs font-medium text-foreground transition-colors cursor-pointer"
              >
                Refresh
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-10 text-center">
                <p className="text-sm text-foreground font-medium">
                  No orders yet
                </p>
                <p className="mt-1.5 text-sm text-muted max-w-md mx-auto">
                  Configure your WhatsApp number in Settings, then send your
                  first cart to{" "}
                  <code className="font-mono text-xs text-foreground">
                    POST /v1/checkout/session
                  </code>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => setTab("quickstart")}
                  className="mt-5 px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-ink text-xs font-medium cursor-pointer"
                >
                  View Quickstart
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-surface overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[760px]">
                  <thead className="border-b border-border text-xs font-mono text-subtle bg-surface-elevated/40">
                    <tr>
                      <th className="px-4 py-3 font-medium">Order</th>
                      <th className="px-4 py-3 font-medium">Items</th>
                      <th className="px-4 py-3 font-medium">Subtotal</th>
                      <th className="px-4 py-3 font-medium">Delivery address</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {orders.map((order) => {
                      const badge =
                        STATUS_STYLE[order.status] ||
                        STATUS_STYLE.awaiting_whatsapp;
                      const isBusy = actionOrder === order.order_code;
                      return (
                        <tr key={order.order_code} className="align-top">
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-xs font-medium text-foreground">
                              {order.order_code}
                            </span>
                            {order.customer_phone && (
                              <span className="block font-mono text-[11px] text-subtle mt-0.5">
                                +{order.customer_phone.replace(/^\+/, "")}
                              </span>
                            )}
                            {order.payment_proof && (
                              <span className="inline-block mt-1 font-mono text-[10px] text-accent">
                                Proof attached
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-muted">
                            {(order.items || []).map((it, idx) => (
                              <div key={idx}>
                                {it.name} ×{it.qty}
                              </div>
                            ))}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-foreground whitespace-nowrap">
                            {order.currency} {order.subtotal}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-muted max-w-[200px]">
                            {order.delivery_address || (
                              <span className="text-subtle">Not provided</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded border font-mono text-[10px] uppercase tracking-wide ${badge}`}
                            >
                              {order.status.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy || order.status === "confirmed"}
                                onClick={() =>
                                  handleOrderAction(order.order_code, "approve")
                                }
                                className="px-2.5 py-1 rounded bg-accent hover:bg-accent-hover disabled:opacity-40 text-accent-ink text-xs font-medium cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || order.status === "rejected"}
                                onClick={() =>
                                  handleOrderAction(order.order_code, "reject")
                                }
                                className="px-2.5 py-1 rounded border border-border hover:border-[#e58577] disabled:opacity-40 text-[#e58577] text-xs font-medium cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SETTINGS / ONBOARDING */}
        {tab === "settings" && (
          <section className="grid lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-7 rounded-xl border border-border bg-surface p-5 sm:p-6 space-y-4"
            >
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  Store &amp; WhatsApp settings
                </h1>
                <p className="text-sm text-muted mt-0.5">
                  Used for dynamic{" "}
                  <code className="font-mono text-xs text-foreground">
                    wa.me
                  </code>{" "}
                  links, order alerts, and payment instructions.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="s-business-name"
                    className="block text-xs text-muted mb-1.5"
                  >
                    Business name
                  </label>
                  <input
                    id="s-business-name"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="s-wa-number"
                    className="block text-xs text-muted mb-1.5"
                  >
                    WhatsApp number (digits / E.164)
                  </label>
                  <input
                    id="s-wa-number"
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+923001234567"
                    className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="s-owner-wa"
                    className="block text-xs text-muted mb-1.5"
                  >
                    Owner alert number
                  </label>
                  <input
                    id="s-owner-wa"
                    type="tel"
                    value={ownerWaNumber}
                    onChange={(e) => setOwnerWaNumber(e.target.value)}
                    placeholder="+923001234567"
                    className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="s-pay-mode"
                    className="block text-xs text-muted mb-1.5"
                  >
                    Payment mode
                  </label>
                  <select
                    id="s-pay-mode"
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(
                        e.target.value === "payment_link"
                          ? "payment_link"
                          : "manual_ss"
                      )
                    }
                    className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground focus:outline-none focus:border-accent"
                  >
                    <option value="manual_ss">
                      Manual bank transfer + screenshot
                    </option>
                    <option value="payment_link">Hosted payment link</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="s-payment-details"
                  className="block text-xs text-muted mb-1.5"
                >
                  Payment details
                </label>
                <textarea
                  id="s-payment-details"
                  rows={4}
                  value={paymentDetails}
                  onChange={(e) => setPaymentDetails(e.target.value)}
                  placeholder={"Meezan Bank\nTitle: Breeze Weave\nIBAN: PK00MEZN000..."}
                  className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-subtle focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-border/80">
                <div>
                  <label
                    htmlFor="s-phone-id"
                    className="block text-xs text-muted mb-1.5"
                  >
                    Meta Phone Number ID{" "}
                    <span className="text-subtle">(optional)</span>
                  </label>
                  <input
                    id="s-phone-id"
                    type="text"
                    value={metaPhoneId}
                    onChange={(e) => setMetaPhoneId(e.target.value)}
                    placeholder="From Meta App Dashboard"
                    className="w-full px-3 py-2.5 rounded-md bg-background border border-border font-mono text-xs text-foreground placeholder:text-subtle focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="s-waba-id"
                    className="block text-xs text-muted mb-1.5"
                  >
                    Meta WABA ID <span className="text-subtle">(optional)</span>
                  </label>
                  <input
                    id="s-waba-id"
                    type="text"
                    value={metaWabaId}
                    onChange={(e) => setMetaWabaId(e.target.value)}
                    placeholder="WhatsApp Business Account ID"
                    className="w-full px-3 py-2.5 rounded-md bg-background border border-border font-mono text-xs text-foreground placeholder:text-subtle focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {settingsErr && (
                <p role="alert" className="text-sm text-[#e58577]">
                  {settingsErr}
                </p>
              )}
              {settingsMsg && (
                <p role="status" className="text-sm text-accent">
                  {settingsMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink text-sm font-medium transition-colors cursor-pointer"
              >
                {savingSettings ? "Saving..." : "Save settings"}
              </button>
            </form>

            {/* Right column: API Key + Meta Embedded Signup */}
            <div className="lg:col-span-5 space-y-5">
              {/* API Key Box */}
              <div className="rounded-xl border border-border bg-surface p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-semibold text-foreground">
                  API Key
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  Keys are hashed with SHA-256 in Postgres. Rotating invalidates
                  your previous key immediately.
                </p>
                <div className="px-3 py-2.5 rounded-md bg-background border border-border font-mono text-xs text-foreground flex items-center justify-between gap-2">
                  <span className="truncate">
                    {oneTimeKey || settings?.api_key_prefix || "Not generated"}
                  </span>
                  {oneTimeKey && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyToClipboard(oneTimeKey);
                        if (ok) {
                          setCopiedKey(true);
                          setTimeout(() => setCopiedKey(false), 1800);
                        }
                      }}
                      className="text-accent hover:text-accent-hover shrink-0 cursor-pointer"
                    >
                      {copiedKey ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={rotatingKey}
                  onClick={handleRotateKey}
                  className="px-4 py-2 rounded-md border border-border hover:border-accent text-xs font-medium text-foreground transition-colors cursor-pointer"
                >
                  {rotatingKey ? "Rotating..." : "Rotate API key"}
                </button>
              </div>

              {/* Meta Embedded Signup */}
              <div className="rounded-xl border border-border bg-surface p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-semibold text-foreground">
                  Connect WhatsApp
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  Link your own WhatsApp Business number via Meta Embedded
                  Signup (App ID{" "}
                  <code className="font-mono text-foreground">
                    1748944249923450
                  </code>
                  ). Currently running in System User mode while Embedded Signup
                  review completes.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setMetaBanner(
                      "Meta Embedded Signup flow is staged for release. Add your Phone Number ID manually on the left or book a quick setup call below."
                    )
                  }
                  className="w-full py-2.5 rounded-md bg-foreground hover:bg-white text-background text-sm font-medium transition-colors cursor-pointer"
                >
                  Connect WhatsApp
                </button>
                {metaBanner && (
                  <p className="text-xs text-muted leading-relaxed pt-1">
                    {metaBanner}
                  </p>
                )}
                <div className="pt-2 border-t border-border/80">
                  <a
                    href={BOOKING_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-accent hover:text-accent-hover underline underline-offset-4"
                  >
                    Stuck? Book a quick setup call
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: QUICKSTART */}
        {tab === "quickstart" && (
          <section className="space-y-5 max-w-3xl">
            <div className="flex items-end justify-between flex-wrap gap-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  Quickstart
                </h1>
                <p className="text-sm text-muted mt-0.5">
                  Send one request when a customer clicks checkout and redirect
                  to <code className="font-mono text-xs text-foreground">whatsapp_url</code>.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setQuickstartLang("js")}
                  className={`pb-1 border-b cursor-pointer ${
                    quickstartLang === "js"
                      ? "border-accent text-foreground font-medium"
                      : "border-transparent text-subtle hover:text-foreground"
                  }`}
                >
                  JavaScript
                </button>
                <button
                  type="button"
                  onClick={() => setQuickstartLang("curl")}
                  className={`pb-1 border-b cursor-pointer ${
                    quickstartLang === "curl"
                      ? "border-accent text-foreground font-medium"
                      : "border-transparent text-subtle hover:text-foreground"
                  }`}
                >
                  cURL
                </button>
              </div>
            </div>

            {!oneTimeKey && (
              <p className="text-xs text-muted">
                Replace <code className="font-mono text-foreground">YOUR_API_KEY</code>{" "}
                with your saved key, or rotate a new key in{" "}
                <button
                  type="button"
                  onClick={() => setTab("settings")}
                  className="text-accent underline underline-offset-4 cursor-pointer"
                >
                  Settings
                </button>{" "}
                to pre-fill this snippet.
              </p>
            )}

            <div className="rounded-lg bg-[#0a0b0b] border border-border overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-surface/60">
                <span className="font-mono text-[11px] text-subtle">
                  {quickstartLang === "js" ? "checkout.js" : "terminal"}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(
                      quickstartLang === "js" ? jsSnippet : curlSnippet
                    );
                    if (ok) {
                      setCopiedSnippet(true);
                      setTimeout(() => setCopiedSnippet(false), 1800);
                    }
                  }}
                  className="text-[11px] font-mono text-accent hover:text-accent-hover cursor-pointer"
                >
                  {copiedSnippet ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="p-4 text-xs sm:text-[13px] font-mono text-[#ecebe6] overflow-x-auto leading-relaxed">
                <code>{quickstartLang === "js" ? jsSnippet : curlSnippet}</code>
              </pre>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
