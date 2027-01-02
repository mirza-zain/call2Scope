from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime, timedelta, timezone

from auth import get_current_tenant, get_tenant
from config import META_APP_SECRET
from datetime_utils import as_utc
from db import get_conn
from schemas import (
    ConnectWhatsAppRequest,
    TenantSettingsUpdateRequest,
    UpdatePaymentSettingsRequest,
    PaymentRequest,
    ExpireApiKeyRequest,
    TenantPaymentStatus,
)
from security import generate_api_key, normalize_phone

router = APIRouter(prefix="/v1/tenant", tags=["Tenant Settings"])


def _serialize_settings(tenant: dict) -> dict:
    return {
        "tenant_id": tenant["tenant_id"],
        "business_name": tenant["business_name"],
        "email": tenant.get("email") or "",
        "whatsapp_number": tenant.get("whatsapp_number") or "",
        "owner_whatsapp_number": tenant.get("owner_whatsapp_number")
        or tenant.get("owner_whatsapp")
        or "",
        "meta_phone_number_id": tenant.get("meta_phone_number_id") or "",
        "meta_waba_id": tenant.get("meta_waba_id") or "",
        "payment_details": tenant.get("payment_details") or "",
        "payment_mode": tenant.get("payment_mode") or "manual_ss",
        "workflow_mode": tenant.get("workflow_mode") or "checkout",
        "bank_name": tenant.get("bank_name") or "",
        "account_title": tenant.get("account_title") or "",
        "account_number": tenant.get("account_number") or "",
        "iban": tenant.get("iban") or "",
        "api_key_prefix": tenant.get("api_key_prefix") or "",
        "plan_status": tenant.get("plan_status") or "trial",
        "discount_pct": tenant.get("discount_pct", 50),
    }


def _check_trial_and_payment(tenant: dict) -> dict:
    """Check trial status and payment expiry, raise HTTPException if expired.
    
    Rules:
    - Trial: 5 days from account creation
    - After trial ends: 2-day grace period where API still works
    - After grace period: API key expires (401/403)
    - is_active=False means account suspended
    """
    plan_status = tenant.get("plan_status", "trial")
    is_active = tenant.get("is_active", True)
    trial_ends_at = tenant.get("trial_ends_at")
    api_key = tenant.get("api_key")

    now = datetime.now(timezone.utc)

    # If account is suspended, block access
    if not is_active:
        raise HTTPException(
            status_code=403,
            detail="API access suspended. Please send your payment screenshot to reactivate WARelay.",
        )

    # Trial logic
    is_trial = plan_status == "trial" and trial_ends_at is not None

    if is_trial:
        # Trial active - check if 5 days have passed
        try:
            trial_end_dt = as_utc(trial_ends_at)
        except (ValueError, TypeError):
            trial_end_dt = None
        if trial_end_dt and now > trial_end_dt:
            # Trial period ended - start 2-day grace period
            grace_end = trial_end_dt + timedelta(days=2)
            if now > grace_end:
                # Grace period expired - invalidate API key
                if api_key:
                    # Clear the API key to force re-auth / re-rotation
                    with get_conn() as conn:
                        with conn.cursor() as cur:
                            cur.execute(
                                "UPDATE tenants SET api_key = NULL WHERE tenant_id = %s",
                                (tenant["tenant_id"],),
                            )
                            conn.commit()
                raise HTTPException(
                    status_code=402,
                    detail=(
                        f"Your 5-day free trial has ended. You qualify for "
                        f"{tenant.get('discount_pct', 50)}% off for your first month—"
                        f"send your payment screenshot to activate WARelay."
                    ),
                )
            # Within grace period - API still works, but warn
            days_remaining = max(0, (grace_end - now).days + 1)
            # We don't block but could add a warning header later
            return {"plan_status": "trial_grace", "grace_days": days_remaining, "is_trial": True}

    # Active plan - no restrictions
    return {"plan_status": plan_status, "is_trial": False, "grace_days": None}


def _serialize_tenant_with_status(tenant: dict) -> dict:
    """Serialize tenant adding payment/expiry status."""
    base = _serialize_settings(tenant)
    status_check = _check_trial_and_payment(tenant)
    base.update({
        "is_trial": status_check.get("is_trial", False),
        "plan_status": status_check.get("plan_status", "active"),
        "grace_days": status_check.get("grace_days"),
    })
    return base


@router.get("/settings")
def get_settings(tenant: dict = Depends(get_current_tenant)):
    return {"settings": _serialize_tenant_with_status(tenant)}


@router.put("/settings")
def update_settings(
    payload: TenantSettingsUpdateRequest,
    tenant: dict = Depends(get_current_tenant),
):
    wa_digits = normalize_phone(payload.whatsapp_number) or None
    owner_digits = normalize_phone(payload.owner_whatsapp_number) or None

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE tenants
                SET business_name = %s,
                    whatsapp_number = %s,
                    meta_phone_number_id = %s,
                    meta_waba_id = %s,
                    payment_details = %s,
                    owner_whatsapp_number = %s,
                    owner_whatsapp = %s,
                    payment_mode = %s,
                    workflow_mode = COALESCE(%s, workflow_mode)
                WHERE tenant_id = %s
                RETURNING *
                """,
                (
                    payload.business_name,
                    wa_digits,
                    payload.meta_phone_number_id,
                    payload.meta_waba_id,
                    payload.payment_details,
                    owner_digits,
                    owner_digits,
                    payload.payment_mode,
                    payload.workflow_mode,
                    tenant["tenant_id"],
                ),
            )
            updated = cur.fetchone()
            conn.commit()

    return {"status": "updated", "message": "Settings saved.", "settings": _serialize_tenant_with_status(updated)}


@router.post("/api-key/rotate")
def rotate_api_key(tenant: dict = Depends(get_current_tenant)):
    """Rotate API key. If trial/grace period expired, this also clears the old key."""
    plaintext_key, key_hash, key_prefix = generate_api_key()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE tenants
                SET api_key_hash = %s,
                    api_key_prefix = %s,
                    api_key = NULL
                WHERE tenant_id = %s
                """,
                (key_hash, key_prefix, tenant["tenant_id"]),
            )
            conn.commit()

    return {
        "api_key": plaintext_key,
        "api_key_prefix": key_prefix,
        "message": "New API key generated. Copy it now—it won't be shown again.",
    }


@router.post("/whatsapp/connect")
def connect_whatsapp(
    payload: ConnectWhatsAppRequest,
    tenant: dict = Depends(get_current_tenant),
):
    """Stores Meta Embedded Signup identifiers (waba_id, phone_number_id) for the
    authenticated tenant. When Option B App Review completes, `payload.code` is
    exchanged server-side using META_APP_SECRET (never logged or returned).
    """
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE tenants
                SET meta_waba_id = COALESCE(%s, meta_waba_id),
                    meta_phone_number_id = COALESCE(%s, meta_phone_number_id)
                WHERE tenant_id = %s
                RETURNING *
                """,
                (
                    payload.waba_id,
                    payload.phone_number_id,
                    tenant["tenant_id"],
                ),
            )
            updated = cur.fetchone()
            conn.commit()

    return {
        "status": "connected",
        "code_received": bool(payload.code),
        "token_exchange_configured": bool(META_APP_SECRET),
        "message": (
            "WhatsApp Business account linked."
            if (payload.waba_id or payload.phone_number_id)
            else "Authorization code received."
        ),
        "settings": _serialize_tenant_with_status(updated),
    }


# --- Payment processing endpoints ---

@router.post("/pay")
def process_payment(
    payload: PaymentRequest,
    tenant: dict = Depends(get_current_tenant),
):
    """Mark payment as received for the authenticated tenant.
    
    Updates payment mode, details, and extends the plan from trial to active.
    Resets any expiry flags and generates a fresh API key.
    """
    from sqlalchemy import text

    with get_conn() as conn:
        with conn.cursor() as cur:
            # Mark payment as received - extend plan to active
            cur.execute(
                """
                UPDATE tenants
                SET plan_status = 'active',
                    payment_mode = %s,
                    payment_details = %s,
                    bank_name = %s,
                    account_title = %s,
                    account_number = %s,
                    iban = %s,
                    is_active = TRUE,
                    trial_ends_at = NULL,
                    api_key = NULL,
                    api_key_hash = NULL,
                    api_key_prefix = NULL
                WHERE tenant_id = %s
                RETURNING *
                """,
                (
                    payload.payment_mode,
                    payload.payment_details,
                    payload.bank_name,
                    payload.account_title,
                    payload.account_number,
                    payload.iban,
                    tenant["tenant_id"],
                ),
            )
            updated = cur.fetchone()
            conn.commit()

    # Generate fresh API key since old one was cleared
    plaintext_key, key_hash, key_prefix = generate_api_key()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE tenants
                SET api_key_hash = %s,
                    api_key_prefix = %s,
                    api_key = %s
                WHERE tenant_id = %s
                """,
                (key_hash, key_prefix, plaintext_key, tenant["tenant_id"]),
            )
            conn.commit()

    return {
        "status": "paid",
        "message": "Payment received! WARelay account activated.",
        "api_key": plaintext_key,
        "api_key_prefix": key_prefix,
        "settings": _serialize_tenant_with_status(updated),
    }


@router.get("/payment-status", response_model=TenantPaymentStatus)
def get_payment_status(tenant: dict = Depends(get_current_tenant)):
    """Get the current payment/trial status for the authenticated tenant."""
    status_check = _check_trial_and_payment(tenant)
    tenant_data = {
        "plan_status": status_check.get("plan_status", "active"),
        "is_trial": status_check.get("is_trial", False),
        "trial_ends_at": tenant.get("trial_ends_at"),
        "api_expires_at": None,  # Will be set when grace period ends
        "is_active": tenant.get("is_active", True),
    }

    # If in grace period, set api_expires_at
    if status_check.get("is_trial") and status_check.get("grace_days"):
        now = datetime.now(timezone.utc)
        try:
            trial_ends = as_utc(tenant["trial_ends_at"])
        except (KeyError, ValueError, TypeError):
            trial_ends = now
        grace_end = trial_ends + timedelta(days=2)
        tenant_data["api_expires_at"] = grace_end.isoformat()

    return tenant_data


@router.post("/expire-key")
def expire_api_key(
    payload: ExpireApiKeyRequest,
    tenant: dict = Depends(get_current_tenant),
):
    """Force API key expiration (for when payment is overdue).
    
    Returns a new key so the tenant can still access the API while
    arranging payment, or returns 402 if the key has already expired.
    """
    # Check current status first
    status_check = _check_trial_and_payment(tenant)

    if not status_check.get("is_trial", False) and status_check.get("plan_status") == "active":
        # Account is active, just rotate the key
        plaintext_key, key_hash, key_prefix = generate_api_key()

        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE tenants
                    SET api_key_hash = %s,
                        api_key_prefix = %s,
                        api_key = %s
                    WHERE tenant_id = %s
                    """,
                    (key_hash, key_prefix, plaintext_key, tenant["tenant_id"]),
                )
                conn.commit()

        return {
            "status": "rotated",
            "message": "API key rotated successfully.",
            "api_key": plaintext_key,
            "api_key_prefix": key_prefix,
        }

    # Trial or grace period expired - return 402
    raise HTTPException(
        status_code=402,
        detail="Payment required. Your trial/grace period has expired. Send payment screenshot to activate.",
    )