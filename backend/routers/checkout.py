import json
import uuid
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException

from auth import get_tenant
from db import get_conn
from schemas import CreateSessionRequest
from security import normalize_phone

router = APIRouter(prefix="/v1/checkout", tags=["Checkout"])


@router.post("/session")
def create_checkout_session(
    payload: CreateSessionRequest,
    tenant: dict = Depends(get_tenant),
):
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart items cannot be empty")

    wa_raw = tenant.get("whatsapp_number")
    wa_digits = normalize_phone(wa_raw)
    if not wa_digits:
        raise HTTPException(
            status_code=400,
            detail=f"Tenant whatsapp_number is not configured. raw={wa_raw!r}, keys={list(tenant.keys())}",
        )

    subtotal = sum(item.qty * item.unit_price for item in payload.items)
    session_id = f"cs_{uuid.uuid4().hex[:8]}"
    order_code = f"ORD-{uuid.uuid4().hex[:4].upper()}"
    items_json = json.dumps([item.model_dump() for item in payload.items])

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO sessions (
                    order_code, session_id, tenant_id, external_order_id,
                    items, subtotal, currency, customer_note, callback_url,
                    payment_url, status
                )
                VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, %s, 'awaiting_whatsapp')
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
                    payload.payment_url,
                ),
            )
            conn.commit()

    message = f"Hi {tenant['business_name']}! I want to complete order {order_code}"
    whatsapp_url = f"https://wa.me/{wa_digits}?text={quote(message)}"

    return {
        "session_id": session_id,
        "order_code": order_code,
        "subtotal": subtotal,
        "currency": payload.currency,
        "payment_mode": tenant.get("payment_mode", "manual_ss"),
        "status": "awaiting_whatsapp",
        "whatsapp_url": whatsapp_url,
    }


@router.get("/sessions")
def list_sessions(tenant: dict = Depends(get_tenant)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM sessions WHERE tenant_id = %s ORDER BY created_at DESC",
                (tenant["tenant_id"],),
            )
            return cur.fetchall()
