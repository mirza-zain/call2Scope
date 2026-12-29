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

    lines = ["Please transfer the total to:"]
    if session.get("bank_name"):
        lines.append(f"Bank: {session['bank_name']}")
    if session.get("account_title"):
        lines.append(f"Account Title: {session['account_title']}")
    if session.get("account_number"):
        lines.append(f"Account No: {session['account_number']}")
    if session.get("iban"):
        lines.append(f"IBAN: {session['iban']}")

    lines.append("\nOnce paid, reply with your Delivery Address and Payment Screenshot to confirm.")
    return "\n".join(lines)


def send_whatsapp_message(
    to_phone: str,
    text: str,
    phone_number_id: Optional[str] = None,
):
    pid = phone_number_id or META_PHONE_NUMBER_ID
    if not META_ACCESS_TOKEN or not pid:
        print(f"[MOCK WA SEND -> {to_phone}]:\n{text}\n")
        return

    url = f"https://graph.facebook.com/v21.0/{pid}/messages"
    headers = {
        "Authorization": f"Bearer {META_ACCESS_TOKEN}",
        "Content-Type": "application/json",
    }
    body = {
        "messaging_product": "whatsapp",
        "to": to_phone.lstrip("+"),
        "type": "text",
        "text": {"body": text},
    }

    with httpx.Client(timeout=10.0) as client:
        res = client.post(url, headers=headers, json=body)
        if res.status_code >= 400:
            print(f"[META SEND ERROR {res.status_code}]: {res.text}")