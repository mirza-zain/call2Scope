from typing import Optional
import httpx

from config import META_ACCESS_TOKEN, META_PHONE_NUMBER_ID


def build_payment_instructions(session: dict) -> str:
    mode = session.get("payment_mode") or "manual_ss"

    if mode == "payment_link" and session.get("payment_url"):
        return (
            f"Pay securely here:\n{session['payment_url']}\n\n"
            "Please share your Delivery Address right here so we can dispatch your order."
        )

    # Prefer the unified freeform payment_details field when populated
    payment_details = (session.get("payment_details") or "").strip()
    if payment_details:
        return (
            f"Payment details:\n{payment_details}\n\n"
            "Once paid, reply with your Delivery Address and Payment Screenshot to confirm."
        )

    # Fall back to legacy structured bank fields if any exist
    detail_lines = []
    if (session.get("bank_name") or "").strip():
        detail_lines.append(f"Bank: {session['bank_name'].strip()}")
    if (session.get("account_title") or "").strip():
        detail_lines.append(f"Account Title: {session['account_title'].strip()}")
    if (session.get("account_number") or "").strip():
        detail_lines.append(f"Account No: {session['account_number'].strip()}")
    if (session.get("iban") or "").strip():
        detail_lines.append(f"IBAN: {session['iban'].strip()}")

    if detail_lines:
        return (
            "Please transfer the total to:\n"
            + "\n".join(detail_lines)
            + "\n\nOnce paid, reply with your Delivery Address and Payment Screenshot to confirm."
        )

    # Gracefully handle blank/null payment details
    return (
        "Reply with your Delivery Address here and our team will share payment details "
        "to confirm your order."
    )


def send_whatsapp_message(
    to_phone: str,
    text: str,
    phone_number_id: Optional[str] = None,
):
    pid = phone_number_id or META_PHONE_NUMBER_ID
    to_digits = "".join(ch for ch in str(to_phone or "") if ch.isdigit())
    if not to_digits:
        return

    if not META_ACCESS_TOKEN or not pid:
        print(f"[MOCK WA SEND -> {to_digits}]:\n{text}\n")
        return

    url = f"https://graph.facebook.com/v21.0/{pid}/messages"
    headers = {
        "Authorization": f"Bearer {META_ACCESS_TOKEN}",
        "Content-Type": "application/json",
    }
    body = {
        "messaging_product": "whatsapp",
        "to": to_digits,
        "type": "text",
        "text": {"body": text},
    }

    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.post(url, headers=headers, json=body)
            if res.status_code >= 400:
                print(f"[META SEND ERROR {res.status_code}] phone_number_id={pid}")
    except httpx.HTTPError as exc:
        print(f"[META SEND EXCEPTION] {type(exc).__name__}")
