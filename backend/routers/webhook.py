import re
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import PlainTextResponse

from auth import get_tenant
from config import META_VERIFY_TOKEN
from db import get_conn
from schemas import IncomingWebhook
from services.whatsapp import build_payment_instructions, send_whatsapp_message

router = APIRouter(tags=["Webhook"])


def _fetch_session_with_tenant(order_code: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    s.*,
                    t.owner_whatsapp,
                    t.business_name,
                    t.payment_mode,
                    t.bank_name,
                    t.account_title,
                    t.account_number,
                    t.iban
                FROM sessions s
                JOIN tenants t ON s.tenant_id = t.tenant_id
                WHERE s.order_code = %s
                """,
                (order_code,),
            )
            return cur.fetchone()


def _format_items(items: list, currency: str) -> str:
    return "\n".join(
        [
            f"• {item['name']} x{item['qty']} ({item['sku']}) - {currency} {item['qty'] * item['unit_price']}"
            for item in items
        ]
    )


@router.get("/webhook")
def verify_meta_webhook(request: Request):
    params = request.query_params
    mode = params.get("hub.mode")
    token = params.get("hub.verify_token")
    challenge = params.get("hub.challenge")

    if mode == "subscribe" and token == META_VERIFY_TOKEN:
        return PlainTextResponse(content=challenge or "", status_code=200)

    raise HTTPException(status_code=403, detail="Webhook verification failed")


@router.post("/webhook")
async def receive_meta_webhook(request: Request):
    data = await request.json()

    try:
        entry = data["entry"][0]["changes"][0]["value"]
        messages = entry.get("messages")
        if not messages:
            return {"status": "ignored_status_update"}

        msg = messages[0]
        from_phone = msg.get("from", "")
        msg_type = msg.get("type", "")
        phone_number_id = entry.get("metadata", {}).get("phone_number_id")
    except (KeyError, IndexError, TypeError):
        return {"status": "ignored_invalid_payload"}

    text_body = msg.get("text", {}).get("body", "").strip() if msg_type == "text" else ""
    if not text_body:
        return {"status": "non_text_received", "type": msg_type}

    text_upper = text_body.upper()
    match = re.search(r"ORD-[A-Z0-9]{4}", text_upper)
    if not match:
        send_whatsapp_message(
            from_phone,
            "Couldn't find an order code. Please include your code (e.g., ORD-D944).",
            phone_number_id,
        )
        return {"status": "no_order_code"}

    order_code = match.group(0)
    session = _fetch_session_with_tenant(order_code)
    if not session:
        send_whatsapp_message(from_phone, f"Order {order_code} was not found.", phone_number_id)
        return {"status": "order_not_found"}

    owner_wa = (session.get("owner_whatsapp") or "").lstrip("+")

    if owner_wa and from_phone.lstrip("+") == owner_wa:
        if "APPROVE" in text_upper:
            new_status = "confirmed"
        elif "REJECT" in text_upper:
            new_status = "rejected"
        else:
            send_whatsapp_message(
                from_phone,
                f"To manage {order_code}, reply: APPROVE {order_code} or REJECT {order_code}",
                phone_number_id,
            )
            return {"status": "owner_help_sent"}

        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE sessions SET status = %s WHERE order_code = %s",
                    (new_status, order_code),
                )
                conn.commit()

        send_whatsapp_message(
            from_phone,
            f"Done! Order {order_code} is now marked as {new_status.upper()}.",
            phone_number_id,
        )
        if session.get("customer_phone"):
            cust_msg = (
                f"Great news! Your order {order_code} has been confirmed."
                if new_status == "confirmed"
                else f"Update: Your order {order_code} could not be confirmed. Please contact support."
            )
            send_whatsapp_message(session["customer_phone"], cust_msg, phone_number_id)

        return {"status": "owner_command_processed", "new_status": new_status}

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE sessions SET customer_phone = %s, status = 'under_review' WHERE order_code = %s",
                (from_phone, order_code),
            )
            conn.commit()

    items_summary = _format_items(session["items"], session["currency"])
    payment_block = build_payment_instructions(session)

    send_whatsapp_message(
        from_phone,
        (
            f"Got it! Order {order_code} received:\n{items_summary}\n\n"
            f"Subtotal: {session['currency']} {session['subtotal']}\n\n"
            f"{payment_block}"
        ),
        phone_number_id,
    )

    if owner_wa:
        send_whatsapp_message(
            owner_wa,
            (
                f"New Order Alert: {order_code}\n"
                f"Customer: +{from_phone}\n"
                f"{items_summary}\n"
                f"Total: {session['currency']} {session['subtotal']}\n\n"
                f"Reply 'APPROVE {order_code}' to confirm or 'REJECT {order_code}' to cancel."
            ),
            phone_number_id,
        )

    return {"status": "customer_order_updated"}


@router.post("/v1/webhook/simulate")
def simulate_whatsapp_webhook(
    payload: IncomingWebhook,
    tenant: dict = Depends(get_tenant),
):
    text_upper = payload.text.upper().strip()
    match = re.search(r"ORD-[A-Z0-9]{4}", text_upper)
    if not match:
        return {"reply": "Couldn't find an order code. Please include your code (e.g., ORD-D944)."}

    order_code = match.group(0)
    session = _fetch_session_with_tenant(order_code)
    if not session or session["tenant_id"] != tenant["tenant_id"]:
        return {"reply": f"Order {order_code} was not found."}

    owner_wa = (tenant.get("owner_whatsapp") or "").lstrip("+")

    if owner_wa and payload.customer_phone.lstrip("+") == owner_wa:
        if "APPROVE" in text_upper:
            new_status = "confirmed"
        elif "REJECT" in text_upper:
            new_status = "rejected"
        else:
            return {"reply": f"To manage {order_code}, reply: APPROVE {order_code} or REJECT {order_code}"}

        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE sessions SET status = %s WHERE order_code = %s AND tenant_id = %s",
                    (new_status, order_code, tenant["tenant_id"]),
                )
                conn.commit()

        return {
            "mode": "owner_command",
            "order_code": order_code,
            "new_status": new_status,
            "owner_reply": f"Done! Order {order_code} is now marked as {new_status.upper()}.",
        }

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE sessions SET customer_phone = %s, status = 'under_review' WHERE order_code = %s",
                (payload.customer_phone, order_code),
            )
            conn.commit()

    items_summary = _format_items(session["items"], session["currency"])
    payment_block = build_payment_instructions(session)

    return {
        "mode": "customer_order",
        "order_code": order_code,
        "new_status": "under_review",
        "customer_reply": (
            f"Got it! Order {order_code} received:\n{items_summary}\n\n"
            f"Subtotal: {session['currency']} {session['subtotal']}\n\n"
            f"{payment_block}"
        ),
        "owner_alert_sent_to": tenant["owner_whatsapp"],
    }