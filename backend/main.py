from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
from urllib.parse import quote
import uuid
import re

# Creating app instance
app = FastAPI(
    title="Call2Scope API",
    description="Plug and play WhatsApp checkout & voice-brief API",
    version="1.0.0",
)

# CORS middleware Allows nextjs on localhost to call this API

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Mock Database, it will provide KEY = API which will be given to client
TENANTS: Dict[str, dict] = {
    "c2s_live_breeze_123" : {
        "tenant_id": "breeze_weave",
        "business_name": "Breeze Weave",
        "whatsapp_number": "15556691090",
        "owner_whatsapp": "923150757174",
        "mode": "store_order",
    }
}

# Store created checkout sessions: {"Ord-A1B2": {......} }
SESSIONS: Dict[str, dict] = {}

# Auth Middleware, FastAPI reads the Authorization header automatically. Using Depends(get_tenant) on a route to protect it with this check.
def get_tenant(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid Authorization header. Use: Bearer <API KEY>"
        )
    api_key = authorization.replace("Bearer ", "").strip()
    tenant = TENANTS.get(api_key)

    if not tenant:
        raise HTTPException(status_code=401, detail="Invalid API Key")

    return tenant

# Requesting body schemas (Pydantic = TypeScript types + automatic validation)
class CartItem(BaseModel):
    sku: str
    name: str
    qty: int = Field(gt=0, description="Quantity must be at least 1")
    unit_price: float = Field(ge=0, description="Price per unit")

class CreateSessionRequest(BaseModel):
    external_order_id: Optional[str] = None
    items: List[CartItem]
    currency: str = "PKR"
    customer_note: Optional[str] = None
    callback_url: Optional[str] = None

# Health check Route
@app.get('/health')
def health_check():
    return {"status": "ok", "service": "call2scope_api"}

# Universal Checkout Session Endpoint
@app.post("/v1/checkout/session")
def create_checkout_session(
    payload: CreateSessionRequest,
    tenant: dict = Depends(get_tenant) # Runs auth middleware first
): 
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart items cannot be empty")

    # Calculating total safely on the backend
    subtotal = sum(item.qty * item.unit_price for item in payload.items)

    # Generating shortm human friendly codes
    session_id = f"cs_{uuid.uuid4().hex[:8]}"
    order_code = f"ORD-{uuid.uuid4().hex[:4].upper()}"

    # Saving session under this specific tenant
    SESSIONS[order_code] = {
        "session_id": session_id,
        "order_code": order_code,
        "tenant_id": tenant["tenant_id"],
        "external_order_id": payload.external_order_id,
        "items": [item.model_dump() for item in payload.items],
        "subtotal": subtotal,
        "currency": payload.currency,
        "customer_note": payload.customer_note,
        "callback_url": payload.callback_url,
        "status": "awaiting_whatsapp",
    }

    # Building the clean WhatsApp link
    message = f"Hi {tenant['business_name']}! I want to complete order {order_code}"
    whatsapp_url = f"https://wa.me/{tenant['whatsapp_number']}?text={quote(message)}"

    return {
        "session_id": session_id,
        "order_code": order_code,
        "subtotal": subtotal,
        "currency": payload.currency,
        "status": "awaiting_whatsapp",
        "whatsapp_url": whatsapp_url
    }

# listing all sessions for this tenant
@app.get("/v1/checkout/sessions")
def list_sessions(tenant: dict = Depends(get_tenant)):
    return [
        s for s in SESSIONS.values() if s["tenant_id"] == tenant["tenant_id"]
    ]


# Schema for simulating incoming whatsapp message from a customer
class IncomingWebhook(BaseModel):
    customer_phone: str
    text: str

# Simulated WhatsApp Webhook 
@app.post("/v1/webhook/simulate")
def simulate_whatsapp_webhook(
    payload: IncomingWebhook,
    tenant: dict = Depends(get_tenant)
): 
    # Extracting "ORD-XXXX" from the customer message using regex
    match = re.search(r"ORD-[A-Z0-9]{4}", payload.text.upper())
    if not match:
        return {
            "reply": "Couldn't find an order code. Please inclde your code(e.g., ORD-4B8F)"
        }
    order_code = match.group(0)
    session = SESSIONS.get(order_code)

    # verify the order exists and belongs to this tenant
    if not session or session["tenant_id"] != tenant["tenant_id"]:
        return {
            "reply": f"Order {order_code} was not found"
        }

    # Update status and attach the customer phone number
    session["customer_phone"] = payload.customer_phone
    session["status"] = 'under review'

    # Build the formatted item summary 
    items_summary = "\n".join(
        [
            f". {item["name"]} x{item["qty"]} ({item['sku']}) - {session["currency"]} {item["qty"] * item["unit_price"]}"
            for item in session["items"]
        ]
    )

    customer_reply = (
        f"Got it! Order {order_code} received:\n{items_summary}\n\n"
        f"Subtotal: {session["currency"]} {session["subtotal"]}\n"
        "Please send your Delivery Address, Promo Code (if any), and Payment Screenshot to confirm."
    )

    # 5. Build the alert that gets sent to the Owner's WhatsApp (mocked here for Postman)
    owner_alert = (
        f"New Order Alert: {order_code}\n"
        f"Customer: {payload.customer_phone}\n"
        f"{items_summary}\n"
        f"Total: {session['currency']} {session['subtotal']}\n"
        "Review & approve in your Call2Scope dashboard."
    )

    return {
        "order_code": order_code,
        "new_status": session["status"],
        "customer_reply": customer_reply,
        "owner_alert_sent_to": tenant["owner_whatsapp"],
        "owner_alert_preview": owner_alert,
    }

# Manual One-Tap Approval (Called from your Admin Dashboard)
@app.post("/v1/checkout/sessions/{order_code}/approve")
def approve_order(order_code: str, tenant: dict = Depends(get_tenant)):
    session = SESSIONS.get(order_code.upper())
    if not session or session["tenant_id"] != tenant["tenant_id"]:
        raise HTTPException(status_code=404, detail="Order not found")

    session["status"] = "confirmed"
    return {
        "order_code": session["order_code"],
        "status": session["status"],
        "message": f"Order {session['order_code']} approved! Ready to send WhatsApp confirmation.",
    }