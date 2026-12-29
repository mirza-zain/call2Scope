from fastapi import APIRouter, Depends, HTTPException

from auth import get_tenant
from db import get_conn
from schemas import UpdatePaymentSettingsRequest

router = APIRouter(prefix="/v1/tenant", tags=["Tenant Settings"])


@router.get("/payment-settings")
def get_payment_settings(tenant: dict = Depends(get_tenant)):
    return {
        "tenant_id": tenant["tenant_id"],
        "business_name": tenant["business_name"],
        "payment_mode": tenant.get("payment_mode") or "manual_ss",
        "bank_name": tenant.get("bank_name") or "",
        "account_title": tenant.get("account_title") or "",
        "account_number": tenant.get("account_number") or "",
        "iban": tenant.get("iban") or "",
    }


@router.put("/payment-settings")
def update_payment_settings(
    payload: UpdatePaymentSettingsRequest,
    tenant: dict = Depends(get_tenant),
):
    if payload.payment_mode not in ("manual_ss", "payment_link"):
        raise HTTPException(
            status_code=400,
            detail="payment_mode must be 'manual_ss' or 'payment_link'",
        )

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE tenants
                SET payment_mode = %s,
                    bank_name = %s,
                    account_title = %s,
                    account_number = %s,
                    iban = %s
                WHERE tenant_id = %s
                RETURNING payment_mode, bank_name, account_title, account_number, iban
                """,
                (
                    payload.payment_mode,
                    payload.bank_name,
                    payload.account_title,
                    payload.account_number,
                    payload.iban,
                    tenant["tenant_id"],
                ),
            )
            updated = cur.fetchone()
            conn.commit()

    return {
        "status": "updated",
        "message": "Payment settings saved! New WhatsApp orders will use these details.",
        "settings": updated,
    }