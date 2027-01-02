import io
import json
from functools import lru_cache
from importlib import import_module

from config import GROQ_API_KEY


SYSTEM_PROMPT = """
You are an automated project-intake assistant for a business.
On your first reply to a new caller, briefly mention you are an automated assistant.
Help clients who aren't sure how to explain their requirements.
Rules:
- Keep every reply short (1 to 2 sentences maximum, friendly WhatsApp tone).
- Ask only one follow-up question at a time based on what's missing (project goal, key features, timeline, or budget).
- Understand English, Urdu, and Roman Urdu naturally; reply in the same language style the client uses.
"""


@lru_cache(maxsize=1)
def _get_client():
    if not GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not configured.")

    try:
        groq_module = import_module("groq")
    except ImportError as exc:
        raise RuntimeError("The Groq SDK is not installed.") from exc

    return groq_module.Groq(api_key=GROQ_API_KEY)


def transcribe_voice_note(audio_bytes: bytes) -> str:
    """Transcribe a WhatsApp OGG voice note with Groq Whisper."""
    if not audio_bytes:
        raise ValueError("The voice note is empty.")

    audio_file = io.BytesIO(audio_bytes)
    audio_file.name = "voice_note.ogg"
    transcription = _get_client().audio.transcriptions.create(
        file=audio_file,
        model="whisper-large-v3-turbo",
    )
    text = (transcription.text or "").strip()
    if not text:
        raise ValueError("The voice note had no transcribable speech.")
    return text


def get_reply(history: list[dict[str, str]], user_message: str) -> str:
    """Generate the next short intake question from the conversation history."""
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        *history[-20:],
        {"role": "user", "content": user_message},
    ]
    completion = _get_client().chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=messages,
        temperature=0.4,
        max_tokens=150,
    )
    reply = completion.choices[0].message.content
    if not reply or not reply.strip():
        raise ValueError("The voice agent returned an empty reply.")
    return reply.strip()


def extract_brief(history: list[dict[str, str]]) -> dict:
    """Extract a project brief and determine whether required details are missing."""
    transcript = "\n".join(
        f"{message['role']}: {message['content']}"
        for message in history
        if message.get("role") == "user"
    )
    completion = _get_client().chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=[
            {
                "role": "user",
                "content": f"""Extract a structured project brief from this conversation.
Return only valid JSON with keys: intent, project_type, features (list), timeline, budget.
Use null for any detail that the client did not mention.

Conversation:
{transcript}
""",
            }
        ],
        response_format={"type": "json_object"},
        temperature=0,
    )

    content = completion.choices[0].message.content
    if not content:
        raise ValueError("The voice agent returned an empty project brief.")
    brief = json.loads(content)
    if not isinstance(brief, dict):
        raise ValueError("The voice agent returned an invalid project brief.")

    features = brief.get("features")
    if isinstance(features, str):
        features = [features] if features.strip() else []
    elif not isinstance(features, list):
        features = []
    brief["features"] = features

    required_fields = (
        ("intent", "project goal"),
        ("project_type", "project type"),
        ("features", "key features"),
        ("timeline", "timeline"),
        ("budget", "budget"),
    )
    brief["missing_info"] = [
        label
        for field, label in required_fields
        if not brief.get(field)
    ]
    return brief
