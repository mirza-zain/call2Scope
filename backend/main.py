import os
import json 
from dotenv import load_dotenv

load_dotenv() # Loads /emv BEFORE importing models

from fastapi import FastAPI, Request, Query
from fastapi.responses import PlainTextResponse, JSONResponse
from whatsapp import download_audio, send_text_message
from agent import transcribe_voice_note, get_reply, extract_brief

app = FastAPI()

VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "call2scope_secret_123")

@app.get("/")
def health_check():
    return{"status": "ok", "message": "Call2Scope WhatsApp Intake running!"}

@app.get("/webhook")
async def verify_webhook(
    hub_mode: str = Query(None, alias="hub.mode"),
    hub_verify_token: str = Query(None, alias="hub.verify_token"),
    hub_challenge: str = Query(None, alias="hub.challenge"),
):
    if hub_mode == "subscribe" and hub_verify_token == VERIFY_TOKEN:
        print("Webhook verified by Meta!")
        return PlainTextResponse(content=hub_challenge, status_code=200)
    return PlainTextResponse(content="Forbidden", status_code=403)

@app.post("/webhook")
async def recieve_message(request: Request):
    body = await request.json()

    try: 
        entry = body.get("entry", [{}])[0]
        changes = entry.get("changes", [{}])[0]
        value = changes.get("value", [])
        messages = value.get("messages", [])

        # Ignoring deliver/read status updates
        if not messages:
            return JSONResponse(content={"status": "ignored"}, status_code=200)

        msg = messages[0]
        sender = msg.get("from")
        msg_type = msg.get("type")

        user_text = None

        if msg_type == "text":
            user_text = msg["text"]["body"]
            print(f"[TEXT] {sender}: {user_text}")

        elif msg_type == "audio":
            media_id = msg["audio"]["id"]
            print(f"[VOICE NOTE] {sender} downloading {media_id}...")
            audio_bytes = await download_audio(media_id)
            user_text = transcribe_voice_note(audio_bytes)
            print(f"[TRANSCRIBED] {sender}: {user_text}")

        if user_text:
            # 1. Generate and send the short WhatsApp reply
            reply = get_reply(sender, user_text)
            await send_text_message(sender, reply)
            print(f"[REPLIED] {reply}")

            # 2. Extract and print the live structured Project Brief
            brief = extract_brief(sender)
            print("[LIVE BRIEF]")
            print(json.dumps(brief, indent=2))

    except Exception as e:
        print(f"Error handling webhook: {e}")

    return JSONResponse(content={"status": "ok"}, status_code=200)
    