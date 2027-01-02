from fastapi import APIRouter, Request

from db import get_conn
from schemas import WaitlistRequest
from security import waitlist_limiter

router = APIRouter(prefix="/v1", tags=["Waitlist"])


@router.post("/waitlist")
def join_waitlist(payload: WaitlistRequest, request: Request):
    waitlist_limiter.check(request)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO waitlist (name, email, whatsapp_number, business_type)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (email) DO NOTHING
                RETURNING id, email
                """,
                (
                    payload.name,
                    payload.email,
                    payload.whatsapp_number,
                    payload.business_type,
                ),
            )
            row = cur.fetchone()
            conn.commit()

    if not row:
        return {"status": "already_joined", "message": "You're already on the waitlist!"}

    return {
        "status": "joined",
        "message": "Welcome to WARelay! You're locked in for the 5-day trial + 50% off your first month.",
    }
