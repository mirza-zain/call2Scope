import os 
import httpx

WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN")
PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID")
GRAPH_URL = "https://graph.facebook.com/v25.0"

HEADERS = {
    "Authorization": f"Bearer {WHATSAPP_TOKEN}",
    "Content-Type": "application/json"
}

async def download_audio(media_id: str) -> bytes:
    """
    Asking Graph API for the temporary download URL.
    Download the actual .ogg audio bytes using the same Bearer token.
    """
    async with httpx.AsyncClient() as client:
        meta_res = await client.get(
            f"{GRAPH_URL}/{media_id}",
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        meta_res.raise_for_status()
        audio_url = meta_res.json()["url"]

        audio_res = await client.get(
            audio_url,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"},
        )
        audio_res.raise_for_status()
        return audio_res.content

async def send_text_message(to: str, text: str):
    """Sending a plain text reply back to the client on WhatsApp"""
    payload = {
        "messaging_product": "whatsapp",
        "to": to,
        "type": "text",
        "text": {"body": text},
    }
    async with httpx.AsyncClient() as client:
        res = await client.post(
            f"{GRAPH_URL}/{PHONE_NUMBER_ID}/messages",
            headers=HEADERS,
            json=payload
        )
        res.raise_for_status()
        return res.json()