import json 
import os
import re
import uuid
from typing import List, Optional
from urllib.parse import quote
from datetime import datetime

import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from psycopg.rows import dict_row

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")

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


# getting connection
def get_conn():
    if not DATABASE_URL:
        raise HTTPException(status_code=500, detail="DATABASE_URL is not configured")
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


# Auth Middleware 
def get_tenant(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid Authorization header. Use: Bearer <API_KEY>"
        )

    api_key = authorization.replace("Bearer ", "").strip()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM tenants WHERE api_key = %s", (api_key,))
            tenant = cur.fetchone()

        if not tenant:
            raise HTTPException(
                status_code=401, 
                detail="Invalid API KEY"
            )

        # Kill Switch
        if not tenant["is_active"] or tenant["plan_status"] == "suspended":
            raise HTTPException(
                status_code=403,
                detail="API access suspended. Please send your payment screenshot to reactivate Call2Scope."
            )

        # 5 days trail
        if (
            tenant["plan_status"] == "trail"
            and tenant["trail_end_at"]
            and datetime.utcnow() > tenant["trail_end_at"]
        ):
            raise HTTPException(
                status_code=402,
                detail=f"Your 5-day free trail has ended. You qualify for {tenant['discount_pct']}% off as a founding user-reply with your payment screenshot to activate/"
            )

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

class IncomingWebhook(BaseModel):
    customer_phone: str
    text: str


# Routes

# Health check Route
@app.get('/health')
def health_check():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
    return {"status": "ok", "database": "connected"}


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
    items_json = json.dumps([item.model_dump() for item in payload.items])

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO sessions (
                    order_code, session_id, tenant_id, external_order_id,
                    items, subtotal, currency, customer_note, callback_url, status
                )
                VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, 'awaiting_whatsapp')
                """,
                (
                    order_code,
                    session_id,
                    tenant["tenant_id"],
                    payload.external_order_id,
                    items_json,
                    subtotal,
                    payload.currency,
                    payload.customer_note,
                    payload.callback_url,
                ),
            )
            conn.commit()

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

# Schema for simulating incoming whatsapp message from a customer

# Simulated WhatsApp Webhook 
@app.post("/v1/webhook/simulate")
def simulate_whatsapp_webhook(
    payload: IncomingWebhook,
    tenant: dict = Depends(get_tenant)
): 
    # Extracting "ORD-XXXX" from the customer message using regex
    text_upper = payload.text.upper().strip()
    match = re.search(r"ORD-[A-Z0-9]{4}", text_upper)
    if not match:
        return {
            "reply": "Couldn't find an order code. Please inclde your code(e.g., ORD-4B8F)"
        }
    order_code = match.group(0)

    # Case A: Message is from the Owner WhatsApp Approval Command
    if tenant["owner_whatsapp"] and payload.customer_phone.lstrip("+") == tenant["owner_whatsapp"].lstrip("+"):
        if "APPROVE" in text_upper:
            new_status = "confirmed"
        elif "REJECT" in text_upper:
            new_status = "rejected"
        else:
            return {
                "reply": f"To manage {order_code}, reply: APPROVE {order_code} or REJECT {order_code}"
            }
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE sessions
                    SET status = %s
                    WHERE order_code = %s AND tenant_id = %s
                    RETURNING order_code, status, customer_phone
                    """,
                    (new_status, order_code, tenant["tenant_id"]),
                )
                session = cur.fetchone()
                conn.commit()

        if not session:
            return {"reply": f"Order {order_code} not found."}

        return {
            "mode": "owner_command",
            "order_code": session["order_code"],
            "new_status": session["status"],
            "owner_reply": f"Done! Order {order_code} is now marked as {new_status.upper()}.",
            "customer_notification_preview": (
                f"Great news! Your order {order_code} has been confirmed."
                if new_status == "confirmed"
                else f"Update: Your order {order_code} could not be confirmed. Please contact support."
            ),
        }

    # --- CASE B: Message is from a CUSTOMER ---
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE sessions
                SET customer_phone = %s, status = 'under_review'
                WHERE order_code = %s AND tenant_id = %s
                RETURNING *
                """,
                (payload.customer_phone, order_code, tenant["tenant_id"]),
            )
            session = cur.fetchone()
            conn.commit()

    if not session:
        return {"reply": f"Order {order_code} was not found."}

    items_summary = "\n".join(
        [
            f"• {item['name']} x{item['qty']} ({item['sku']}) - {session['currency']} {item['qty'] * item['unit_price']}"
            for item in session["items"]
        ]
    )

    return {
        "mode": "customer_order",
        "order_code": order_code,
        "new_status": session["status"],
        "customer_reply": (
            f"Got it! Order {order_code} received:\n{items_summary}\n\n"
            f"Subtotal: {session['currency']} {session['subtotal']}\n"
            "Please send your Delivery Address, Promo Code (if any), and Payment Screenshot to confirm."
        ),
        "owner_alert_sent_to": tenant["owner_whatsapp"],
        "owner_alert_preview": (
            f"New Order Alert: {order_code}\n"
            f"Customer: {payload.customer_phone}\n"
            f"{items_summary}\n"
            f"Total: {session['currency']} {session['subtotal']}\n\n"
            f"Reply 'APPROVE {order_code}' to confirm or 'REJECT {order_code}' to cancel."
        ),
    }

# Manual One-Tap Approval (Called from your Admin Dashboard)
@app.post("/v1/checkout/sessions/{order_code}/approve")
def approve_order(order_code: str, tenant: dict = Depends(get_tenant)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE sessions
                SET status = 'confirmed'
                WHERE order_code = %s AND tenant_id = %s
                RETURNING order_code, status
                """,
                (order_code.upper(), tenant["tenant_id"])
            )
            session = cur.fetchone()
            conn.commit()
    if not session:
        raise HTTPException(status_code=404, detail="Order not found")

    return {
        "order_code": session["order_code"],
        "status": session["status"],
        "message": f"Order {session['order_code']} approved! Ready to send WhatsApp confirmation.",
    }

@app.get("/v1/checkout/sessions")
def list_sessions(tenant: dict = Depends(get_tenant)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM sessions WHERE tenant_id = %s ORDER BY created_at DESC",
                (tenant["tenant_id"],),
            )
            return cur.fetchall()

class WaitlistRequest(BaseModel):
    name: str
    email: str
    whatsapp_number: Optional[str] = None
    business_type: str = "ecommerce"  # ecommerce, agency, freelancer


@app.post("/v1/waitlist")
def join_waitlist(payload: WaitlistRequest):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO waitlist (name, email, whatsapp_number, business_type)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (email) DO NOTHING
                RETURNING id, email
                """,
                (payload.name, payload.email, payload.whatsapp_number, payload.business_type),
            )
            row = cur.fetchone()
            conn.commit()

    if not row:
        return {"status": "already_joined", "message": "You're already on the waitlist!"}

    return {
        "status": "joined",
        "message": "Welcome to Call2Scope! You're locked in for the 5-day trial + 50% founding discount.",
    }