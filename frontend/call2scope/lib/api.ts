export const DEFAULT_API_BASE = "https://call2scope.onrender.com";

const TOKEN_STORAGE_KEY = "warelay_jwt";
const ONETIME_KEY_STORAGE = "warelay_new_api_key";

export function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.split(",")[0].trim().replace(/\/$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return `${window.location.protocol}//${host}:8000`;
    }
  }
  return DEFAULT_API_BASE;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function setOneTimeApiKey(apiKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ONETIME_KEY_STORAGE, apiKey);
  } catch {
    // ignore
  }
}

export function getOneTimeApiKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(ONETIME_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function clearOneTimeApiKey(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ONETIME_KEY_STORAGE);
  } catch {
    // ignore
  }
}

export function formatApiError(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === "object" && "msg" in first) {
      return String(first.msg);
    }
  }
  return "Something went wrong. Please try again.";
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
    return true;
  } catch {
    return false;
  }
}

export async function apiFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
}

export interface OrderItem {
  sku: string;
  name: string;
  qty: number;
  unit_price: number;
}

export interface OrderRecord {
  order_code: string;
  session_id: string;
  external_order_id?: string | null;
  items: OrderItem[];
  subtotal: number | string;
  currency: string;
  customer_phone?: string | null;
  customer_note?: string | null;
  delivery_address?: string | null;
  payment_proof?: string | null;
  payment_url?: string | null;
  status: string;
  created_at: string;
  updated_at?: string;
}

export interface VoiceBriefRecord {
  brief_id: number;
  customer_phone: string;
  transcript: string;
  brief: {
    intent: string | null;
    project_type: string | null;
    features: string[];
    timeline: string | null;
    budget: string | null;
    missing_info: string[];
  };
  created_at: string;
}

export interface TenantSettings {
  tenant_id: string;
  business_name: string;
  email: string;
  whatsapp_number: string;
  owner_whatsapp_number: string;
  meta_phone_number_id: string;
  meta_waba_id: string;
  payment_details: string;
  payment_mode: "manual_ss" | "payment_link";
  workflow_mode: "checkout" | "voice_brief";
  api_key_prefix: string;
  plan_status: string;
  discount_pct: number;
}
