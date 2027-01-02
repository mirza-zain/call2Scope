"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  type VoiceBriefRecord,
} from "@/lib/api";

type Tab = "orders" | "briefs" | "settings" | "quickstart";

interface TestCartItem {
  sku: string;
  name: string;
  qty: number;
  unit_price: number;
}

interface TestCheckoutResult {
  session_id: string;
  order_code: string;
  subtotal: number;
  currency: string;
  status: string;
  whatsapp_url: string;
  [key: string]: unknown;
}

declare global {
  interface Window {
    fbAsyncInit?: () => void;
    FB?: {
      init: (config: Record<string, unknown>) => void;
      login: (
        cb: (response: { authResponse?: { code?: string } }) => void,
        options: Record<string, unknown>
      ) => void;
    };
  }
}

const BOOKING_URL =
  process.env.NEXT_PUBLIC_BOOKING_URL || "https://cal.com";
const META_APP_ID =
  process.env.NEXT_PUBLIC_META_APP_ID || "1748944249923450";
const META_CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID || "";

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-[#d9efe3] text-[#16875a] border-[#b7dcc6]",
  under_review: "bg-[#fbf0c9] text-[#8a5a00] border-[#e8d38f]",
  awaiting_whatsapp: "bg-surface-elevated text-muted border-border",
  rejected: "bg-[#fbe0dd] text-[#b43428] border-[#e8b8b1]",
};

export default function DashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("orders");
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [voiceBriefs, setVoiceBriefs] = useState<VoiceBriefRecord[]>([]);
  const [briefsError, setBriefsError] = useState("");
  const [settings, setSettings] = useState<TenantSettings | null>(null);
  const [oneTimeKey, setOneTimeKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [quickstartLang, setQuickstartLang] = useState<"js" | "curl">("js");

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsErr, setSettingsErr] = useState("");
  const [ordersErr, setOrdersErr] = useState("");
  const [workflowMode, setWorkflowMode] = useState<
    "checkout" | "voice_brief"
  >("checkout");
  const [rotatingKey, setRotatingKey] = useState(false);
  const [actionOrder, setActionOrder] = useState<string | null>(null);

  // Meta Embedded Signup state
  const [connectingMeta, setConnectingMeta] = useState(false);
  const [metaMsg, setMetaMsg] = useState("");
  const [metaErr, setMetaErr] = useState("");
  const metaSessionRef = useRef<{ waba_id?: string; phone_number_id?: string }>(
    {}
  );

  // Interactive Test Store state
  const [testApiKey, setTestApiKey] = useState("");
  const [testCurrency, setTestCurrency] = useState("PKR");
  const [testItems, setTestItems] = useState<TestCartItem[]>([
    { sku: "BW-CRM", name: "Cream Crochet Kufi", qty: 2, unit_price: 2500 },
    { sku: "BW-BLK", name: "Obsidian Crochet Kufi", qty: 1, unit_price: 2500 },
  ]);
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState("");
  const [testResult, setTestResult] = useState<TestCheckoutResult | null>(null);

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
    setWorkflowMode(
      s.workflow_mode === "voice_brief" ? "voice_brief" : "checkout"
    );
    setPaymentMode(
      s.payment_mode === "payment_link" ? "payment_link" : "manual_ss"
    );
    setPaymentDetails(s.payment_details || "");
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const [settingsRes, ordersRes, briefsRes] = await Promise.all([
        apiFetch("/v1/tenant/settings"),
        apiFetch("/v1/orders"),
        apiFetch("/v1/agent/briefs"),
      ]);

      if (
        settingsRes.status === 401 ||
        ordersRes.status === 401 ||
        briefsRes.status === 401
      ) {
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

      if (briefsRes.ok) {
        const bData = await briefsRes.json();
        setVoiceBriefs(bData?.briefs || []);
        setBriefsError("");
      } else {
        const bData = await briefsRes.json().catch(() => null);
        setBriefsError(formatApiError(bData?.detail));
      }

      const params = new URLSearchParams(window.location.search);
      const requestedTab = params.get("tab");
      if (
        requestedTab === "orders" ||
        requestedTab === "briefs" ||
        requestedTab === "settings" ||
        requestedTab === "quickstart"
      ) {
        setTab(requestedTab);
      }
      const freshKey = getOneTimeApiKey();
      if (freshKey) {
        setOneTimeKey(freshKey);
        setTestApiKey(freshKey);
      }
    } finally {
      setLoading(false);
    }
  }, [applySettingsToForm, router]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Listen for Meta Embedded Signup session info postMessage events
  useEffect(() => {
    if (!META_CONFIG_ID) return;

    function handleMessage(event: MessageEvent) {
      if (
        event.origin !== "https://www.facebook.com" &&
        event.origin !== "https://web.facebook.com"
      ) {
        return;
      }
      try {
        const payload =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (payload?.type === "WA_EMBEDDED_SIGNUP") {
          const data = payload?.data || {};
          if (data.waba_id || data.phone_number_id) {
            metaSessionRef.current = {
              waba_id: data.waba_id,
              phone_number_id: data.phone_number_id,
            };
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  function loadFacebookSdk(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (window.FB) {
        window.FB.init({
          appId: META_APP_ID,
          autoLogAppEvents: true,
          xfbml: true,
          version: "v21.0",
        });
        resolve();
        return;
      }

      window.fbAsyncInit = () => {
        window.FB?.init({
          appId: META_APP_ID,
          autoLogAppEvents: true,
          xfbml: true,
          version: "v21.0",
        });
        resolve();
      };

      const existing = document.getElementById("facebook-jssdk");
      if (existing) {
        existing.addEventListener("load", () => resolve());
        return;
      }

      const script = document.createElement("script");
      script.id = "facebook-jssdk";
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      script.async = true;
      script.defer = true;
      script.crossOrigin = "anonymous";
      script.onerror = () => reject(new Error("Could not load Meta SDK"));
      document.body.appendChild(script);
    });
  }

  async function handleConnectWhatsApp() {
    if (!META_CONFIG_ID) return;
    setConnectingMeta(true);
    setMetaMsg("");
    setMetaErr("");
    metaSessionRef.current = {};

    try {
      await loadFacebookSdk();
      if (!window.FB) {
        setMetaErr("Meta SDK failed to initialize.");
        setConnectingMeta(false);
        return;
      }

      window.FB.login(
        async (response) => {
          const code = response?.authResponse?.code;
          if (!code) {
            setMetaErr("WhatsApp signup was cancelled before completing.");
            setConnectingMeta(false);
            return;
          }

          try {
            const res = await apiFetch("/v1/tenant/whatsapp/connect", {
              method: "POST",
              body: JSON.stringify({
                code,
                waba_id: metaSessionRef.current.waba_id || null,
                phone_number_id: metaSessionRef.current.phone_number_id || null,
              }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
              setMetaErr(formatApiError(data?.detail));
              return;
            }
            if (data?.settings) applySettingsToForm(data.settings);
            setMetaMsg(data?.message || "WhatsApp Business account connected.");
          } catch {
            setMetaErr("Failed to save WhatsApp connection.");
          } finally {
            setConnectingMeta(false);
          }
        },
        {
          config_id: META_CONFIG_ID,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: "",
            sessionInfoVersion: "3",
          },
        }
      );
    } catch {
      setMetaErr("Could not load Meta Embedded Signup SDK.");
      setConnectingMeta(false);
    }
  }

  async function handleRefreshOrders() {
    const res = await apiFetch("/v1/orders");
    if (res.ok) {
      const data = await res.json();
      setOrders(data?.orders || []);
    }
  }

  async function handleRefreshVoiceBriefs() {
    try {
      const res = await apiFetch("/v1/agent/briefs");
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setBriefsError(formatApiError(data?.detail));
        return;
      }
      setVoiceBriefs(data?.briefs || []);
      setBriefsError("");
    } catch {
      setBriefsError("Could not reach the backend API. Check your server URL.");
    }
  }

  async function handleOrderAction(
    orderCode: string,
    action: "approve" | "reject" | "delete"
  ) {
    if (
      action === "delete" &&
      !window.confirm(`Delete rejected order ${orderCode}? This cannot be undone.`)
    ) {
      return;
    }

    setActionOrder(orderCode);
    setOrdersErr("");
    try {
      const encodedOrderCode = encodeURIComponent(orderCode);
      const isDelete = action === "delete";
      const res = await apiFetch(
        isDelete
          ? `/v1/orders/${encodedOrderCode}`
          : `/v1/checkout/sessions/${encodedOrderCode}/${action}`,
        { method: isDelete ? "DELETE" : "POST" }
      );
      if (res.ok) {
        if (isDelete) {
          setOrders((current) =>
            current.filter((order) => order.order_code !== orderCode)
          );
        } else {
          await handleRefreshOrders();
        }
      } else {
        const data = await res.json().catch(() => null);
        setOrdersErr(formatApiError(data?.detail));
      }
    } catch (error) {
      setOrdersErr(
        error instanceof Error ? error.message : "Could not update this order."
      );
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
          workflow_mode: workflowMode,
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
        setTestApiKey(data.api_key);
      }
      if (settings && data?.api_key_prefix) {
        setSettings({ ...settings, api_key_prefix: data.api_key_prefix });
      }
      setSettingsMsg(
        "New API key generated. Copy it now—it won't be shown again."
      );
    } catch {
      setSettingsErr("Could not rotate API key.");
    } finally {
      setRotatingKey(false);
    }
  }

  async function handleCreateTestOrder(e: React.FormEvent) {
    e.preventDefault();
    setTestError("");
    setTestResult(null);

    const keyToUse = testApiKey.trim();
    if (!keyToUse) {
      setTestError(
        "Enter your c2s_live_... API key above (or rotate one in Settings)."
      );
      return;
    }

    const validItems = testItems
      .filter((it) => it.name.trim() && it.qty > 0 && it.unit_price >= 0)
      .map((it) => ({
        sku: it.sku.trim() || "SKU-1",
        name: it.name.trim(),
        qty: Number(it.qty),
        unit_price: Number(it.unit_price),
      }));

    if (validItems.length === 0) {
      setTestError("Add at least one valid item with quantity > 0.");
      return;
    }

    setTestLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/v1/checkout/session`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${keyToUse}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          external_order_id: `TEST-${Math.floor(100 + Math.random() * 900)}`,
          currency: testCurrency.trim().toUpperCase() || "PKR",
          customer_note: "Test order from WARelay Dashboard",
          items: validItems,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setTestError(formatApiError(data?.detail));
        return;
      }
      setTestResult(data);
      void handleRefreshOrders();
    } catch {
      setTestError("Could not reach the backend API. Check your server URL.");
    } finally {
      setTestLoading(false);
    }
  }

  async function handleLogout() {
    await apiFetch("/v1/auth/logout", { method: "POST" }).catch(() => null);
    clearStoredToken();
    clearOneTimeApiKey();
    router.push("/login");
  }

  const testTotal = testItems.reduce(
    (sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unit_price) || 0),
    0
  );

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
      { sku: "BW-CRM", name: "Cream Crochet Kufi", qty: 2, unit_price: 2500 },
      { sku: "BW-BLK", name: "Obsidian Crochet Kufi", qty: 1, unit_price: 2500 }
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
      { "sku": "BW-CRM", "name": "Cream Crochet Kufi", "qty": 2, "unit_price": 2500 },
      { "sku": "BW-BLK", "name": "Obsidian Crochet Kufi", "qty": 1, "unit_price": 2500 }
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
              href="/docs"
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
                { id: "briefs", label: "Voice briefs" },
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
              Plan: {settings.plan_status} · {settings.discount_pct}% off your first
              month
            </span>
          )}
        </div>

        {/* One-time API Key Banner */}
        {oneTimeKey && (
          <div className="mb-8 rounded-xl border border-accent/30 bg-accent-soft p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            {ordersErr && (
              <p role="alert" className="text-sm text-[#b43428]">
                {ordersErr}
              </p>
            )}

            {orders.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-10 text-center">
                <p className="text-sm text-foreground font-medium">
                  No orders yet
                </p>
                <p className="mt-1.5 text-sm text-muted max-w-md mx-auto">
                  Configure your WhatsApp number in Settings, then try your
                  first test order in Quickstart.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("quickstart")}
                  className="mt-5 px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-ink text-xs font-medium cursor-pointer"
                >
                  Open Quickstart &amp; Test Store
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
                      const canApprove =
                        settings?.payment_mode === "payment_link" ||
                        Boolean(order.payment_proof);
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
                              <a
                                href={order.payment_proof}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block mt-1 font-mono text-[10px] text-accent hover:underline"
                              >
                                View payment proof
                              </a>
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
                                disabled={
                                  isBusy ||
                                  order.status === "confirmed" ||
                                  !canApprove
                                }
                                title={
                                  !canApprove
                                    ? "Payment proof is required before approval."
                                    : undefined
                                }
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
                                className="px-2.5 py-1 rounded border border-border hover:border-[#b43428] disabled:opacity-40 text-[#b43428] text-xs font-medium cursor-pointer"
                              >
                                Reject
                              </button>
                              {order.status === "rejected" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleOrderAction(order.order_code, "delete")
                                  }
                                  className="px-2.5 py-1 rounded border border-border hover:border-[#b43428] disabled:opacity-40 text-[#b43428] text-xs font-medium cursor-pointer"
                                >
                                  Delete
                                </button>
                              )}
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

        {/* VOICE BRIEFS */}
        {tab === "briefs" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  Voice briefs
                </h1>
                <p className="text-sm text-muted mt-0.5">
                  Completed project intakes from WhatsApp voice notes and messages.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRefreshVoiceBriefs}
                className="px-3.5 py-1.5 rounded-md border border-border hover:border-accent text-xs font-medium text-foreground transition-colors cursor-pointer"
              >
                Refresh
              </button>
            </div>
            {briefsError && (
              <p role="alert" className="text-sm text-[#b43428]">
                {briefsError}
              </p>
            )}
            {voiceBriefs.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-8 text-center">
                <p className="text-sm text-foreground font-medium">
                  No completed briefs yet
                </p>
                <p className="mt-1.5 text-sm text-muted">
                  Choose Voice brief in Settings, then ask a client to send a
                  voice note or describe their project by text.
                </p>
              </div>
            ) : (
              <div className="grid gap-4">
                {voiceBriefs.map((record) => (
                  <article
                    key={record.brief_id}
                    className="rounded-xl border border-border bg-surface p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-medium text-foreground">
                        {record.brief.project_type || "Project brief"}
                      </h2>
                      <span className="font-mono text-xs text-subtle">
                        +{record.customer_phone} ·{" "}
                        {new Date(record.created_at).toLocaleString()}
                      </span>
                    </div>
                    <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-subtle">Goal</dt>
                        <dd className="text-foreground">
                          {record.brief.intent || "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-subtle">Timeline</dt>
                        <dd className="text-foreground">
                          {record.brief.timeline || "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-subtle">Budget</dt>
                        <dd className="text-foreground">
                          {record.brief.budget || "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-subtle">Features</dt>
                        <dd className="text-foreground">
                          {record.brief.features.join(", ") || "Not provided"}
                        </dd>
                      </div>
                    </dl>
                    <details className="text-sm text-muted">
                      <summary className="cursor-pointer hover:text-foreground">
                        View conversation transcript
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap">
                        {record.transcript}
                      </p>
                    </details>
                  </article>
                ))}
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
                  Workspace &amp; WhatsApp settings
                </h1>
                <p className="text-sm text-muted mt-0.5">
                  Configure your selected checkout or voice brief workflow and
                  connected WhatsApp number.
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

              <div>
                <label
                  htmlFor="s-workflow-mode"
                  className="block text-xs text-muted mb-1.5"
                >
                  WhatsApp workflow
                </label>
                <select
                  id="s-workflow-mode"
                  value={workflowMode}
                  onChange={(e) =>
                    setWorkflowMode(
                      e.target.value === "voice_brief"
                        ? "voice_brief"
                        : "checkout"
                    )
                  }
                  className="w-full px-3 py-2.5 rounded-md bg-background border border-border text-sm text-foreground focus:outline-none focus:border-accent"
                >
                  <option value="checkout">Checkout and order tracking</option>
                  <option value="voice_brief">
                    Voice notes and project briefs
                  </option>
                </select>
                <p className="mt-1.5 text-xs text-muted">
                  Voice brief mode needs a connected Meta number and the
                  backend&apos;s GROQ_API_KEY configuration.
                </p>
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
                <p role="alert" className="text-sm text-[#b43428]">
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
                  Link your WhatsApp Business number directly via Meta Embedded
                  Signup (App ID{" "}
                  <code className="font-mono text-foreground">
                    {META_APP_ID}
                  </code>
                  ).
                </p>

                {META_CONFIG_ID ? (
                  <button
                    type="button"
                    disabled={connectingMeta}
                    onClick={handleConnectWhatsApp}
                    className="w-full py-2.5 rounded-md bg-foreground hover:bg-white disabled:opacity-60 text-background text-sm font-medium transition-colors cursor-pointer"
                  >
                    {connectingMeta
                      ? "Connecting WhatsApp..."
                      : "Connect WhatsApp"}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 rounded-md bg-surface-elevated border border-border text-subtle text-sm font-medium cursor-not-allowed"
                    >
                      Connect WhatsApp
                    </button>
                    <p className="text-xs text-muted leading-relaxed">
                      Manual Setup Active — Enter your Phone Number ID on the
                      left or book a free 15-min setup call.
                    </p>
                  </>
                )}

                {metaErr && (
                  <p role="alert" className="text-xs text-[#b43428]">
                    {metaErr}
                  </p>
                )}
                {metaMsg && (
                  <p role="status" className="text-xs text-accent">
                    {metaMsg}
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

        {/* TAB 3: QUICKSTART + INTERACTIVE LIVE TEST STORE */}
        {tab === "quickstart" && (
          <section className="space-y-10 max-w-4xl">
            {/* Code Snippet */}
            <div className="space-y-5">
              <div className="flex items-end justify-between flex-wrap gap-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-foreground">
                    Quickstart
                  </h1>
                  <p className="text-sm text-muted mt-0.5">
                    Send one request when a customer clicks checkout and
                    redirect to{" "}
                    <code className="font-mono text-xs text-foreground">
                      whatsapp_url
                    </code>
                    .{" "}
                    <Link
                      href="/docs"
                      className="text-accent hover:text-accent-hover underline underline-offset-4"
                    >
                      Full manual
                    </Link>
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

              <div className="rounded-lg bg-[#0d0c0b] border border-[#2a2622] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-white/5">
                  <span className="font-mono text-[11px] text-[#b8aa9b]">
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
                    className="text-[11px] font-mono text-[#e5ad3a] hover:text-[#f0c76a] cursor-pointer"
                  >
                    {copiedSnippet ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="p-4 text-xs sm:text-[13px] font-mono text-[#ecebe6] overflow-x-auto leading-relaxed">
                  <code>
                    {quickstartLang === "js" ? jsSnippet : curlSnippet}
                  </code>
                </pre>
              </div>
            </div>

            {/* Interactive Live Test Store */}
            <div
              id="test"
              className="rounded-xl border border-border bg-surface p-5 sm:p-6 space-y-5 scroll-mt-20"
            >
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  Try a Test Checkout
                </h2>
                <p className="text-sm text-muted mt-0.5">
                  Calls your live{" "}
                  <code className="font-mono text-xs text-foreground">
                    POST /v1/checkout/session
                  </code>{" "}
                  endpoint with the cart below so you can open the exact
                  customer WhatsApp flow immediately.
                </p>
              </div>

              <form onSubmit={handleCreateTestOrder} className="space-y-4">
                <div className="grid sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-9">
                    <label
                      htmlFor="t-api-key"
                      className="block text-xs text-muted mb-1.5"
                    >
                      API Key (
                      <code className="font-mono text-foreground">
                        c2s_live_...
                      </code>
                      )
                    </label>
                    <input
                      id="t-api-key"
                      type="text"
                      value={testApiKey}
                      onChange={(e) => setTestApiKey(e.target.value)}
                      placeholder="Paste your c2s_live_... key (or rotate one in Settings)"
                      className="w-full px-3 py-2.5 rounded-md bg-background border border-border font-mono text-xs text-foreground placeholder:text-subtle focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="t-currency"
                      className="block text-xs text-muted mb-1.5"
                    >
                      Currency
                    </label>
                    <input
                      id="t-currency"
                      type="text"
                      maxLength={6}
                      value={testCurrency}
                      onChange={(e) => setTestCurrency(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-md bg-background border border-border font-mono text-xs text-foreground focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                {/* Editable Cart Items */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted">Sample cart</span>
                    <button
                      type="button"
                      onClick={() =>
                        setTestItems((prev) => [
                          ...prev,
                          {
                            sku: `ITEM-${prev.length + 1}`,
                            name: "New Item",
                            qty: 1,
                            unit_price: 1000,
                          },
                        ])
                      }
                      className="text-xs text-accent hover:text-accent-hover cursor-pointer"
                    >
                      + Add item
                    </button>
                  </div>

                  {testItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        aria-label="Item name"
                        value={item.name}
                        onChange={(e) => {
                          const next = [...testItems];
                          next[idx] = { ...item, name: e.target.value };
                          setTestItems(next);
                        }}
                        className="col-span-5 sm:col-span-5 px-2.5 py-2 rounded-md bg-background border border-border text-xs text-foreground focus:outline-none focus:border-accent"
                      />
                      <input
                        type="text"
                        aria-label="SKU"
                        value={item.sku}
                        onChange={(e) => {
                          const next = [...testItems];
                          next[idx] = { ...item, sku: e.target.value };
                          setTestItems(next);
                        }}
                        className="col-span-3 sm:col-span-2 px-2.5 py-2 rounded-md bg-background border border-border font-mono text-xs text-muted focus:outline-none focus:border-accent"
                      />
                      <input
                        type="number"
                        min={1}
                        aria-label="Quantity"
                        value={item.qty}
                        onChange={(e) => {
                          const next = [...testItems];
                          next[idx] = {
                            ...item,
                            qty: Math.max(1, Number(e.target.value) || 1),
                          };
                          setTestItems(next);
                        }}
                        className="col-span-2 sm:col-span-2 px-2 py-2 rounded-md bg-background border border-border font-mono text-xs text-foreground focus:outline-none focus:border-accent"
                      />
                      <input
                        type="number"
                        min={0}
                        aria-label="Unit price"
                        value={item.unit_price}
                        onChange={(e) => {
                          const next = [...testItems];
                          next[idx] = {
                            ...item,
                            unit_price: Math.max(0, Number(e.target.value) || 0),
                          };
                          setTestItems(next);
                        }}
                        className="col-span-2 sm:col-span-2 px-2 py-2 rounded-md bg-background border border-border font-mono text-xs text-foreground focus:outline-none focus:border-accent"
                      />
                      <button
                        type="button"
                        aria-label="Remove item"
                        disabled={testItems.length <= 1}
                        onClick={() =>
                          setTestItems((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="hidden sm:flex col-span-1 items-center justify-center text-xs text-subtle hover:text-[#b43428] disabled:opacity-30 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-border/80">
                  <div className="font-mono text-sm text-foreground">
                    Total:{" "}
                    <span className="text-accent">
                      {testCurrency.toUpperCase()} {testTotal.toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={testLoading}
                    className="px-5 py-2.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink text-sm font-medium transition-colors cursor-pointer"
                  >
                    {testLoading ? "Creating order..." : "Create Test Order"}
                  </button>
                </div>

                {testError && (
                  <p role="alert" className="text-sm text-[#b43428]">
                    {testError}
                  </p>
                )}
              </form>

              {testResult && (
                <div className="pt-4 border-t border-border space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-subtle">
                        GENERATED ORDER CODE
                      </p>
                      <p className="text-xl font-mono font-semibold text-accent">
                        {testResult.order_code}
                      </p>
                    </div>
                    {testResult.whatsapp_url && (
                      <a
                        href={testResult.whatsapp_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-foreground hover:bg-white text-background text-sm font-medium transition-colors"
                      >
                        <span>Open in WhatsApp</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>

                  <div className="rounded-lg bg-[#0d0c0b] border border-[#2a2622] overflow-hidden">
                    <div className="px-4 py-2 border-b border-white/10 bg-white/5 font-mono text-[11px] text-[#b8aa9b]">
                      Live JSON Response (200 OK)
                    </div>
                    <pre className="p-4 text-xs font-mono text-[#ecebe6] overflow-x-auto leading-relaxed">
                      <code>{JSON.stringify(testResult, null, 2)}</code>
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
