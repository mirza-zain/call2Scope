import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from auth import get_current_tenant
from config import IS_PRODUCTION, JWT_EXPIRE_MINUTES, SESSION_COOKIE_NAME
from db import get_conn
from schemas import LoginRequest, SignupRequest
from security import (
    create_access_token,
    generate_api_key,
    hash_password,
    login_limiter,
    normalize_phone,
    signup_limiter,
    verify_password,
)

router = APIRouter(prefix="/v1/auth", tags=["Auth"])


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=IS_PRODUCTION,
        samesite="none" if IS_PRODUCTION else "lax",
        max_age=JWT_EXPIRE_MINUTES * 60,
        path="/",
    )


def _public_tenant(tenant: dict) -> dict:
    return {
        "tenant_id": tenant["tenant_id"],
        "business_name": tenant["business_name"],
        "email": tenant.get("email"),
        "whatsapp_number": tenant.get("whatsapp_number") or "",
        "owner_whatsapp_number": tenant.get("owner_whatsapp_number")
        or tenant.get("owner_whatsapp")
        or "",
        "meta_phone_number_id": tenant.get("meta_phone_number_id") or "",
        "meta_waba_id": tenant.get("meta_waba_id") or "",
        "payment_details": tenant.get("payment_details") or "",
        "payment_mode": tenant.get("payment_mode") or "manual_ss",
        "api_key_prefix": tenant.get("api_key_prefix") or "",
        "plan_status": tenant.get("plan_status") or "trial",
        "discount_pct": tenant.get("discount_pct", 50),
        "trial_ends_at": tenant.get("trial_ends_at").isoformat()
        if tenant.get("trial_ends_at")
        else None,
    }


@router.post("/signup", status_code=201)
def signup(payload: SignupRequest, request: Request, response: Response):
    signup_limiter.check(request)

    tenant_id = f"ten_{uuid.uuid4().hex[:10]}"
    password_hash = hash_password(payload.password)
    plaintext_key, key_hash, key_prefix = generate_api_key()
    wa_digits = normalize_phone(payload.whatsapp_number) or None
    trial_ends_at = datetime.now(timezone.utc) + timedelta(days=5)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT tenant_id FROM tenants WHERE LOWER(email) = %s LIMIT 1",
                (payload.email,),
            )
            if cur.fetchone():
                raise HTTPException(
                    status_code=409,
                    detail="An account with this email already exists. Please log in.",
                )

            cur.execute(
                """
                INSERT INTO tenants (
                    tenant_id, business_name, email, password_hash,
                    api_key_hash, api_key_prefix, whatsapp_number,
                    owner_whatsapp_number, owner_whatsapp,
                    plan_status, discount_pct, is_active, trial_ends_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'trial', 50, TRUE, %s)
                RETURNING *
                """,
                (
                    tenant_id,
                    payload.business_name,
                    payload.email,
                    password_hash,
                    key_hash,
                    key_prefix,
                    wa_digits,
                    wa_digits,
                    wa_digits,
                    trial_ends_at,
                ),
            )
            tenant = cur.fetchone()
            conn.commit()

    token = create_access_token(tenant["tenant_id"], tenant["email"])
    _set_session_cookie(response, token)

    return {
        "access_token": token,
        "token_type": "bearer",
        "api_key": plaintext_key,
        "tenant": _public_tenant(tenant),
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, response: Response):
    login_limiter.check(request)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM tenants WHERE LOWER(email) = %s LIMIT 1",
                (payload.email,),
            )
            tenant = cur.fetchone()

    if not tenant or not verify_password(payload.password, tenant.get("password_hash") or ""):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not tenant.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is suspended")

    token = create_access_token(tenant["tenant_id"], tenant["email"])
    _set_session_cookie(response, token)

    return {
        "access_token": token,
        "token_type": "bearer",
        "tenant": _public_tenant(tenant),
    }


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        secure=IS_PRODUCTION,
        samesite="none" if IS_PRODUCTION else "lax",
    )
    return {"status": "logged_out"}


@router.get("/me")
def me(tenant: dict = Depends(get_current_tenant)):
    return {"tenant": _public_tenant(tenant)}
