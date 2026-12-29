import os 
import io
import json
from importlib import import_module

Groq = import_module("groq").Groq

client = Groq(api_key = os.getenv("GROQ_API_KEY"))

# It stores in memory session
sessions: dict[str, list[dict]] = {}

SYSTEM_PROMPT = """
You are automated AI intake assistant for a business.
On your very firt reply to a new caller, briefly mention you are an automated assistant.
Your job: help clients who aren't sure how to explain their requirement.
Rules:
- Keep every reply SHORT (1 to 2 sentences max, friendy WhatsApp tone).
- Ask ONLY ONE follow-up question at a time based on what's missing (project goal, key features, timeline, or budget).
- Understand English, Urdu, and Roman Urdu naturally; reply in the same language style the client uses.
"""

def transcribe_voice_note(audio_bytes: bytes) -> str:
    """Converting WhatsApp .ogg voice note bytes into text using Groq Whisper"""
    audio_file = io.BytesIO(audio_bytes)
    audio_file.name = "voice_note.ogg"

    transcription = client.audio.transcriptions.create(
        file = audio_file,
        model = "whisper-large-v3-turbo",
    )
    return transcription.text

def get_reply(sender:str, user_message: str) -> str:
    """Generating the next short intake reply while remebering conversation"""
    if sender not in sessions:
        sessions[sender] = [{"role": "system", "content": SYSTEM_PROMPT}]
    
    sessions[sender].append({"role": "user", "content": user_message})
    completion = client.chat.completions.create(
        model = "openai/gpt-oss-120b",
        messages = sessions[sender],
        temperature = 0.4,
        max_tokens = 150,
    )
    reply = completion.choices[0].message.content.strip()
    sessions[sender].append({"role": "assistant", "content": reply})
    return reply

def extract_brief(sender: str) -> dict:
    """turn the conversation so far into a clean JSON Project Brief"""
    history = sessions.get(sender, [])
    transcript = "\n".join(
        f"{m["role"]}: {m["content"]}" for m in history if m["role"] != "system"
    )

    prompt = f"""Extract a structured project brief rom this WhatsApp conversation. 
    Return ONLY valid JSON with keys: intent, project_type, features (list), timeline, budget, missing_info (list).
    Use null for anything not mentioned yet.

    Conversation:
    {transcript}
    """

    completion = client.chat.completions.create(
        model = "openai/gpt-oss-120b",
        messages = [{"role": "user", "content": prompt}],
        response_format = {"type": "json_object"},
        temperature = 0,
    )

    return json.loads(completion.choices[0].message.content)