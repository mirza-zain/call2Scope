from datetime import datetime
from typing import Optional

from fastapi import Header, HTTPException

from db import get_conn


def get_tenant(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid Authorization header. Use: Bearer <API_KEY>",
        )

    api_key = authorization.replace("Bearer ", "").strip()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM tenants WHERE api_key = %s", (api_key,))
            tenant = cur.fetchone()

    if not tenant:
        raise HTTPException(status_code=401, detail="Invalid API KEY")

    if not tenant.get("is_active", True) or tenant.get("plan_status") == "suspended":
        raise HTTPException(
            status_code=403,
            detail="API access suspended. Please send your payment screenshot to reactivate Call2Scope.",
        )

    if (
        tenant.get("plan_status") == "trial"
        and tenant.get("trial_ends_at")
        and datetime.utcnow() > tenant["trial_ends_at"]
    ):
        raise HTTPException(
            status_code=402,
            detail=f"Your 5-day free trial has ended. You qualify for {tenant.get('discount_pct', 50)}% off as a founding user—reply with your payment screenshot to activate.",
        )

    return tenant