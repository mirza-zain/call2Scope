from datetime import datetime
from typing import Optional

from fastapi import Cookie, Header, HTTPException

from config import SESSION_COOKIE_NAME
from datetime import timezone
from datetime_utils import as_utc
from db import get_conn
from security import decode_access_token, hash_api_key


def _check_tenant_status(tenant: dict) -> dict:
    """Check trial status and payment expiry, raise HTTPException if expired.
    
    Rules:
    - Trial: 5 days from account creation
    - After trial ends: 2-day grace period where API still works
    - After grace period: API key is cleared (402)
    - is_active=False means account suspended (403)
    """
    if not tenant.get("is_active", True) or tenant.get("plan_status") == "suspended":
        raise HTTPException(
            status_code=403,
            detail="API access suspended. Please send your payment screenshot to reactivate WARelay.",
        )

    trial_end = tenant.get("trial_ends_at")
    plan_status = tenant.get("plan_status", "trial")

    # If in trial period
    if plan_status == "trial" and trial_end:
        from datetime import datetime, timedelta

        now = datetime.now(timezone.utc)
        # Parse trial_end - could be datetime object or string
        if isinstance(trial_end, str):
            try:
                trial_end = as_utc(trial_end)
            except (ValueError, TypeError):
                trial_end = None
        elif trial_end is not None:
            try:
                trial_end = as_utc(trial_end)
            except (ValueError, TypeError):
                trial_end = None

        if trial_end and now > trial_end:
            # Trial period ended - check grace period
            grace_end = trial_end + timedelta(days=2)
            if now > grace_end:
                # Grace period expired - clear API key
                if tenant.get("api_key"):
                    # Clear the API key
                    try:
                        with get_conn() as conn:
                            with conn.cursor() as cur:
                                cur.execute(
                                    "UPDATE tenants SET api_key = NULL WHERE tenant_id = %s",
                                    (tenant["tenant_id"],),
                                )
                                conn.commit()
                    except Exception:
                        pass
                raise HTTPException(
                    status_code=402,
                    detail=(
                        f"Your 5-day free trial has ended. You qualify for "
                        f"{tenant.get('discount_pct', 50)}% off for your first month—"
                        f"reply with your payment screenshot to activate."
                    ),
                )
            # Within grace period - API still works
            days_remaining = max(0, (grace_end - now).days + 1)
            # Att grace info to the tenant dict for dashboard display
            tenant["_grace_days"] = days_remaining
            tenant["_is_in_grace"] = True
        else:
            # Trial still active
            days_left = max(1, (trial_end - now).days + 1)
            tenant["_trial_days"] = days_left
            tenant["_is_in_trial"] = True

    elif plan_status == "active":
        # Account is active - no restrictions
        pass

    # suspended state already handled above
    return tenant


def _check_tenant_status_current(tenant: dict) -> dict:
    """Simplified status check for get_tenant (API-key auth)."""
    if not tenant.get("is_active", True) or tenant.get("plan_status") == "suspended":
        raise HTTPException(
            status_code=403,
            detail="API access suspended. Please send your payment screenshot to reactivate WARelay.",
        )

    trial_end = tenant.get("trial_ends_at")
    plan_status = tenant.get("plan_status", "trial")

    if plan_status == "trial" and trial_end:
        from datetime import datetime, timedelta

        now = datetime.now(timezone.utc)
        if isinstance(trial_end, str):
            try:
                trial_end = as_utc(trial_end)
            except (ValueError, TypeError):
                trial_end = None
        elif trial_end is not None:
            try:
                trial_end = as_utc(trial_end)
            except (ValueError, TypeError):
                trial_end = None

        if trial_end and now > trial_end:
            grace_end = trial_end + timedelta(days=2)
            if now > grace_end:
                if tenant.get("api_key"):
                    try:
                        with get_conn() as conn:
                            with conn.cursor() as cur:
                                cur.execute(
                                    "UPDATE tenants SET api_key = NULL WHERE tenant_id = %s",
                                    (tenant["tenant_id"],),
                                )
                                conn.commit()
                    except Exception:
                        pass
                raise HTTPException(
                    status_code=402,
                    detail=(
                        f"Your 5-day free trial has ended. You qualify for "
                        f"{tenant.get('discount_pct', 50)}% off for your first month—"
                        f"reply with your payment screenshot to activate."
                    ),
                )
            # Within grace period
            days_remaining = max(0, (grace_end - now).days + 1)
            return {"status": "grace", "grace_days": days_remaining, "plan_status": "trial_grace"}

    return {"status": "active", "plan_status": plan_status}


def get_tenant(authorization: Optional[str] = Header(default=None)) -> dict:
    """API-key authentication for storefront checkout & webhook simulation routes."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid Authorization header. Use: Bearer <API_KEY>",
        )

    api_key = authorization.replace("Bearer ", "", 1).strip()
    if not api_key:
        raise HTTPException(status_code=401, detail="Invalid API key")

    key_hash = hash_api_key(api_key)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT * FROM tenants
                WHERE api_key_hash = %s OR api_key = %s
                LIMIT 1
                """,
                (key_hash, api_key),
            )
            tenant = cur.fetchone()

    if not tenant:
        raise HTTPException(status_code=401, detail="Invalid API key")

    return _check_tenant_status_current(tenant)


def get_current_tenant(
    authorization: Optional[str] = Header(default=None),
    session_cookie: Optional[str] = Cookie(default=None, alias=SESSION_COOKIE_NAME),
) -> dict:
    """JWT authentication for self-serve dashboard & tenant settings routes.
    Accepts either Authorization: Bearer <JWT> or HttpOnly session cookie.
    """
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization.replace("Bearer ", "", 1).strip()
    elif session_cookie:
        token = session_cookie.strip()

    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")

    payload = decode_access_token(token)
    tenant_id = payload["sub"]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM tenants WHERE tenant_id = %s LIMIT 1",
                (tenant_id,),
            )
            tenant = cur.fetchone()

    if not tenant:
        raise HTTPException(status_code=401, detail="Account not found")

    if not tenant.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is suspended")

    return _check_tenant_status(tenant)