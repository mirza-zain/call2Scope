import json
import re
import time
import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.responses import PlainTextResponse

from auth import get_tenant
from config import META_VERIFY_TOKEN, META_ACCESS_TOKEN
from db import get_conn
from schemas import IncomingWebhook
from security import normalize_phone, verify_meta_signature
from services.agent import extract_brief, get_reply, transcribe_voice_note
from services.cloudinary import upload_payment_screenshot
from services.whatsapp import build_payment_instructions, send_whatsapp_message

router = APIRouter(tags=["Webhook"])

_ORDER_SELECT = """
    SELECT
        s.*,
        COALESCE(t.owner_whatsapp_number, t.owner_whatsapp) AS owner_wa_effective,
        t.business_name,
        t.meta_phone_number_id,
        t.payment_mode,
        t.payment_details,
        t.bank_name,
        t.account_title,
        t.account_number,
        t.iban
    FROM sessions s
    JOIN tenants t ON s.tenant_id = t.tenant_id
"""


def _fetch_session_with_tenant(order_code: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"{_ORDER_SELECT} WHERE s.order_code = %s LIMIT 1",
                (order_code,),
            )
            return cur.fetchone()


def _fetch_latest_active_session_for_phone(from_digits: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                {_ORDER_SELECT}
                WHERE regexp_replace(COALESCE(s.customer_phone, ''), '[^0-9]', '', 'g') = %s
                  AND s.status IN ('awaiting_whatsapp', 'under_review')
                ORDER BY s.updated_at DESC NULLS LAST, s.created_at DESC
                LIMIT 1
                """,
                (from_digits,),
            )
            return cur.fetchone()


def _fetch_voice_agent_tenant(phone_number_id: str | None):
    if not phone_number_id:
        return None

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    tenant_id,
                    COALESCE(owner_whatsapp_number, owner_whatsapp) AS owner_wa_effective
                FROM tenants
                WHERE meta_phone_number_id = %s AND workflow_mode = 'voice_brief'
                LIMIT 1
                """,
                (phone_number_id,),
            )
            return cur.fetchone()


def _fetch_voice_conversation(tenant_id: str, customer_phone: str) -> list[dict[str, str]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT messages
                FROM agent_conversations
                WHERE tenant_id = %s AND customer_phone = %s
                """,
                (tenant_id, customer_phone),
            )
            conversation = cur.fetchone()

    if not conversation:
        return []
    messages = conversation.get("messages") or []
    if isinstance(messages, str):
        messages = json.loads(messages)
    if not isinstance(messages, list):
        raise ValueError("Stored voice conversation has an invalid message history.")
    return messages


def _save_voice_conversation(
    tenant_id: str, customer_phone: str, messages: list[dict[str, str]]
) -> None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO agent_conversations (tenant_id, customer_phone, messages)
                VALUES (%s, %s, %s::jsonb)
                ON CONFLICT (tenant_id, customer_phone)
                DO UPDATE SET messages = EXCLUDED.messages, updated_at = NOW()
                """,
                (tenant_id, customer_phone, json.dumps(messages, ensure_ascii=False)),
            )
            conn.commit()


def _complete_voice_brief(
    tenant_id: str,
    customer_phone: str,
    messages: list[dict[str, str]],
    brief: dict,
) -> None:
    transcript = "\n".join(
        message["content"] for message in messages if message.get("role") == "user"
    )
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO voice_briefs (tenant_id, customer_phone, transcript, brief)
                VALUES (%s, %s, %s, %s::jsonb)
                """,
                (
                    tenant_id,
                    customer_phone,
                    transcript,
                    json.dumps(brief, ensure_ascii=False),
                ),
            )
            cur.execute(
                """
                DELETE FROM agent_conversations
                WHERE tenant_id = %s AND customer_phone = %s
                """,
                (tenant_id, customer_phone),
            )
            conn.commit()


def _format_voice_brief(brief: dict) -> str:
    features = brief.get("features") or []
    feature_lines = "\n".join(f"- {feature}" for feature in features) or "- None provided"
    return (
        f"Project: {brief.get('project_type') or 'Not specified'}\n"
        f"Goal: {brief.get('intent') or 'Not specified'}\n"
        f"Features:\n{feature_lines}\n"
        f"Timeline: {brief.get('timeline') or 'Not specified'}\n"
        f"Budget: {brief.get('budget') or 'Not specified'}"
    )


def _process_voice_agent_message(
    tenant: dict,
    from_digits: str,
    msg: dict,
    msg_type: str,
    phone_number_id: str | None,
) -> None:
    if msg_type == "audio":
        media_id = (msg.get("audio") or {}).get("id")
        audio_bytes = _fetch_media_from_meta(media_id) if media_id else b""
        if not audio_bytes:
            send_whatsapp_message(
                from_digits,
                "I couldn't retrieve that voice note. Please send it again or type your message.",
                phone_number_id,
            )
            return
        try:
            user_message = transcribe_voice_note(audio_bytes)
        except Exception as exc:
            print(f"[VOICE TRANSCRIPTION ERROR] {type(exc).__name__}")
            send_whatsapp_message(
                from_digits,
                "I couldn't process that voice note right now. Please try again or type your message.",
                phone_number_id,
            )
            return
    elif msg_type == "text":
        user_message = (msg.get("text") or {}).get("body", "").strip()
        if not user_message:
            return
    else:
        send_whatsapp_message(
            from_digits,
            "Please send a voice note or a text message describing your project.",
            phone_number_id,
        )
        return

    history: list[dict[str, str]] = []
    history_with_user = [{"role": "user", "content": user_message}]
    try:
        history = _fetch_voice_conversation(tenant["tenant_id"], from_digits)
        history_with_user = history + [{"role": "user", "content": user_message}]
        brief = extract_brief(history_with_user)

        if brief["missing_info"]:
            reply = get_reply(history, user_message)
            updated_history = history_with_user + [
                {"role": "assistant", "content": reply}
            ]
            _save_voice_conversation(
                tenant["tenant_id"], from_digits, updated_history
            )
            send_whatsapp_message(from_digits, reply, phone_number_id)
            return

        _complete_voice_brief(
            tenant["tenant_id"], from_digits, history_with_user, brief
        )
        send_whatsapp_message(
            from_digits,
            "I'm the automated assistant. Thanks! I've shared your project brief "
            "with the team, and they'll follow up soon.",
            phone_number_id,
        )
        owner_digits = normalize_phone(tenant.get("owner_wa_effective"))
        if owner_digits:
            send_whatsapp_message(
                owner_digits,
                (
                    f"New project brief from +{from_digits}\n\n"
                    f"{_format_voice_brief(brief)}"
                ),
                phone_number_id,
            )
    except Exception as exc:
        print(f"[VOICE AGENT ERROR] {type(exc).__name__}: {exc}")
        try:
            _save_voice_conversation(
                tenant["tenant_id"],
                from_digits,
                history_with_user,
            )
        except Exception as save_exc:
            print(f"[VOICE CONVERSATION SAVE ERROR] {type(save_exc).__name__}")
        send_whatsapp_message(
            from_digits,
            "I'm having trouble processing your project details right now. Please try again shortly.",
            phone_number_id,
        )


def _format_items(items: list, currency: str) -> str:
    return "\n".join(
        [
            f"• {item['name']} x{item['qty']} ({item['sku']}) - {currency} {item['qty'] * item['unit_price']}"
            for item in items
        ]
    )


def _handle_owner_command(
    order_code: str,
    text_upper: str,
    from_digits: str,
    session: dict,
    phone_number_id: str | None,
) -> None:
    if "APPROVE" in text_upper:
        new_status = "confirmed"
    elif "REJECT" in text_upper:
        new_status = "rejected"
    else:
        send_whatsapp_message(
            from_digits,
            f"To manage {order_code}, reply: APPROVE {order_code} or REJECT {order_code}",
            phone_number_id,
        )
        return

    payment_mode = session.get("payment_mode") or "manual_ss"
    if (
        new_status == "confirmed"
        and payment_mode != "payment_link"
        and not session.get("payment_proof")
    ):
        send_whatsapp_message(
            from_digits,
            f"Payment proof has not been received for {order_code} yet. "
            "The order is still waiting for the customer's screenshot.",
            phone_number_id,
        )
        return

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE sessions
                SET status = %s, updated_at = NOW()
                WHERE order_code = %s AND tenant_id = %s
                  AND (%s != 'confirmed' OR %s = 'payment_link' OR payment_proof IS NOT NULL)
                RETURNING order_code
                """,
                (
                    new_status,
                    order_code,
                    session["tenant_id"],
                    new_status,
                    payment_mode,
                ),
            )
            updated_order = cur.fetchone()
            conn.commit()

    if not updated_order:
        send_whatsapp_message(
            from_digits,
            f"Payment proof has not been received for {order_code} yet. "
            "The order is still waiting for the customer's screenshot.",
            phone_number_id,
        )
        return

    send_whatsapp_message(
        from_digits,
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


def _fetch_media_from_meta(media_id: str) -> bytes:
    """Fetch image bytes from Meta Graph API."""
    try:
        with httpx.Client(timeout=15.0) as client:
            metadata_res = client.get(
                f"https://graph.facebook.com/v21.0/{media_id}",
                params={"access_token": META_ACCESS_TOKEN},
            )
            if metadata_res.status_code != 200:
                print(f"[META MEDIA METADATA ERROR] status={metadata_res.status_code}")
                return b""
            media_url = metadata_res.json().get("url")
            if not media_url:
                print("[META MEDIA METADATA ERROR] response did not include a media URL")
                return b""

            media_res = client.get(
                media_url,
                headers={"Authorization": f"Bearer {META_ACCESS_TOKEN}"},
            )
            if media_res.status_code == 200:
                return media_res.content
            print(f"[META MEDIA DOWNLOAD ERROR] status={media_res.status_code}")
    except (httpx.HTTPError, ValueError, TypeError) as e:
        print(f"[META MEDIA FETCH ERROR] {type(e).__name__}: {e}")
        return b""
    return b""


def _upload_to_cloudinary(image_bytes: bytes, filename: str) -> str:
    """Upload image bytes to Cloudinary and return its URL."""
    try:
        result = upload_payment_screenshot(image_bytes, filename)
        return result["url"]
    except Exception as e:
        print(f"[CLOUDINARY UPLOAD ERROR] {e}")
        return ""


def _process_meta_event(data: dict) -> None:
    try:
        entry = data["entry"][0]["changes"][0]["value"]
        messages = entry.get("messages")
        if not messages:
            return

        msg = messages[0]
        from_digits = normalize_phone(msg.get("from", ""))
        msg_type = msg.get("type", "")
        phone_number_id = entry.get("metadata", {}).get("phone_number_id")
    except (KeyError, IndexError, TypeError):
        return

    if not from_digits:
        return

    text_body = (
        msg.get("text", {}).get("body", "").strip() if msg_type == "text" else ""
    )
    text_upper = text_body.upper()

    # 1. Check for explicit ORD-XXXX code (handles owner commands first)
    match = re.search(r"ORD-[A-Z0-9]{4}", text_upper) if text_body else None
    if match:
        order_code = match.group(0)
        session = _fetch_session_with_tenant(order_code)
        if not session:
            send_whatsapp_message(
                from_digits,
                f"Order {order_code} was not found.",
                phone_number_id,
            )
            return

        owner_digits = normalize_phone(session.get("owner_wa_effective"))
        if owner_digits and from_digits == owner_digits:
            _handle_owner_command(
                order_code, text_upper, from_digits, session, phone_number_id
            )
            return

        # Customer referencing an explicit order code
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE sessions
                    SET customer_phone = %s,
                        status = 'awaiting_whatsapp',
                        updated_at = NOW()
                    WHERE order_code = %s AND tenant_id = %s
                    """,
                    (from_digits, order_code, session["tenant_id"]),
                )
                conn.commit()

        items_summary = _format_items(session["items"], session["currency"])
        payment_block = build_payment_instructions(session)

        send_whatsapp_message(
            from_digits,
            (
                f"Got it! Order {order_code} received:\n{items_summary}\n\n"
                f"Subtotal: {session['currency']} {session['subtotal']}\n\n"
                f"{payment_block}"
            ),
            phone_number_id,
        )

        if owner_digits:
            send_whatsapp_message(
                owner_digits,
                (
                    f"New Order Alert: {order_code}\n"
                    f"Customer: +{from_digits}\n"
                    f"{items_summary}\n"
                    f"Total: {session['currency']} {session['subtotal']}\n\n"
                    + (
                        "Waiting for the customer's payment screenshot. "
                        "No action is needed yet."
                        if (session.get("payment_mode") or "manual_ss") != "payment_link"
                        else f"Reply 'APPROVE {order_code}' to confirm or 'REJECT {order_code}' to cancel."
                    )
                ),
                phone_number_id,
            )
        return

    # 2. Stateful fallback: no ORD-XXXX in message — look up sender's active order
    active_session = _fetch_latest_active_session_for_phone(from_digits)
    if active_session:
        order_code = active_session["order_code"]
        owner_digits = normalize_phone(active_session.get("owner_wa_effective"))

        if msg_type == "text" and text_body:
            with get_conn() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE sessions
                        SET delivery_address = %s,
                            updated_at = NOW()
                        WHERE order_code = %s AND tenant_id = %s
                        """,
                        (text_body, order_code, active_session["tenant_id"]),
                    )
                    conn.commit()

            has_proof = bool(active_session.get("payment_proof"))
            reminder = (
                "We already have your payment screenshot and are reviewing your order."
                if has_proof
                else "Please send a screenshot of your payment here if you haven't yet so we can confirm your order."
            )
            send_whatsapp_message(
                from_digits,
                f"Thanks! We saved your delivery address for order {order_code}:\n\"{text_body}\"\n\n{reminder}",
                phone_number_id,
            )
            return

        if msg_type == "image":
            image_obj = msg.get("image") or {}
            media_id = image_obj.get("id", "unknown")
            caption = (image_obj.get("caption") or "").strip()

            # Fetch the image bytes from Meta Graph API
            image_bytes = _fetch_media_from_meta(media_id)

            if not image_bytes:
                send_whatsapp_message(
                    from_digits,
                    "Could not retrieve the image from Meta. Please try again.",
                    phone_number_id,
                )
                return

            # Generate a filename based on order code and timestamp
            filename = f"order_{order_code}_{int(time.time())}.jpg"

            # Upload to Cloudinary
            cloudinary_url = _upload_to_cloudinary(image_bytes, filename)

            if not cloudinary_url:
                send_whatsapp_message(
                    from_digits,
                    "Could not upload the payment screenshot to our server. Please try again.",
                    phone_number_id,
                )
                return

            # Save the Cloudinary secure_url into payment_proof and flip status
            with get_conn() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE sessions
                        SET payment_proof = %s,
                            delivery_address = COALESCE(NULLIF(%s, ''), delivery_address),
                            status = 'under_review',
                            updated_at = NOW()
                        WHERE order_code = %s AND tenant_id = %s
                        """,
                        (
                            cloudinary_url,
                            caption,
                            order_code,
                            active_session["tenant_id"],
                        ),
                    )
                    conn.commit()

            # Notify the customer
            send_whatsapp_message(
                from_digits,
                f"Payment screenshot received for order {order_code}. We'll confirm shortly!",
                phone_number_id,
            )

            # Notify the owner
            if owner_digits:
                addr = caption or active_session.get("delivery_address") or "Not provided yet"
                send_whatsapp_message(
                    owner_digits,
                    (
                        f"Payment Proof Received: {order_code}\n"
                        f"Customer: +{from_digits}\n"
                        f"Total: {active_session['currency']} {active_session['subtotal']}\n"
                        f"Proof: {cloudinary_url}\n"
                        f"Address: {addr}\n\n"
                        f"Reply 'APPROVE {order_code}' to confirm or 'REJECT {order_code}' to cancel."
                    ),
                    phone_number_id,
                )
            return

        return

    voice_tenant = _fetch_voice_agent_tenant(phone_number_id)
    if voice_tenant:
        _process_voice_agent_message(
            voice_tenant,
            from_digits,
            msg,
            msg_type,
            phone_number_id,
        )
        return

    # 3. No active order found for sender
    if msg_type == "text" and text_body:
        send_whatsapp_message(
            from_digits,
            "Couldn't find an order code. Please include your code (e.g., ORD-D944).",
            phone_number_id,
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
async def receive_meta_webhook(request: Request, background_tasks: BackgroundTasks):
    raw_body = await request.body()
    sig_header = request.headers.get("X-Hub-Signature-256")

    if not verify_meta_signature(raw_body, sig_header):
        raise HTTPException(status_code=403, detail="Invalid webhook signature")

    try:
        data = await request.json()
    except Exception:
        return {"status": "ignored_invalid_json"}

    # Respond 200 OK immediately so Meta doesn't aggressively retry
    background_tasks.add_task(_process_meta_event, data)
    return {"status": "received"}


@router.post("/v1/webhook/simulate")
def simulate_whatsapp_webhook(
    payload: IncomingWebhook,
    tenant: dict = Depends(get_tenant),
):
    text_upper = payload.text.upper().strip()
    match = re.search(r"ORD-[A-Z0-9]{4}", text_upper)
    if not match:
        return {
            "reply": "Couldn't find an order code. Please include your code (e.g., ORD-D944)."
        }

    order_code = match.group(0)
    session = _fetch_session_with_tenant(order_code)
    if not session or session["tenant_id"] != tenant["tenant_id"]:
        return {"reply": f"Order {order_code} was not found."}

    owner_digits = normalize_phone(
        tenant.get("owner_whatsapp_number") or tenant.get("owner_whatsapp")
    )
    sender_digits = normalize_phone(payload.customer_phone)

    if owner_digits and sender_digits == owner_digits:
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
                    SET status = %s, updated_at = NOW()
                    WHERE order_code = %s AND tenant_id = %s
                    """,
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
                """
                UPDATE sessions
                SET customer_phone = %s, status = 'awaiting_whatsapp', updated_at = NOW()
                WHERE order_code = %s AND tenant_id = %s
                """,
                (sender_digits, order_code, tenant["tenant_id"]),
            )
            conn.commit()

    items_summary = _format_items(session["items"], session["currency"])
    payment_block = build_payment_instructions(session)

    return {
        "mode": "customer_order",
        "order_code": order_code,
        "new_status": "awaiting_whatsapp",
        "customer_reply": (
            f"Got it! Order {order_code} received:\n{items_summary}\n\n"
            f"Subtotal: {session['currency']} {session['subtotal']}\n\n"
            f"{payment_block}"
        ),
        "owner_alert_sent_to": owner_digits or None,
    }