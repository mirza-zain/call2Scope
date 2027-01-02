from fastapi import APIRouter, Depends, HTTPException

from auth import get_current_tenant
from db import get_conn
from services.whatsapp import send_whatsapp_message

router = APIRouter(prefix="/v1", tags=["Orders"])


def _update_order_status(order_code: str, new_status: str, tenant: dict) -> dict:
    normalized_code = order_code.strip().upper()
    payment_mode = tenant.get("payment_mode") or "manual_ss"

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE sessions
                SET status = %s,
                    updated_at = NOW()
                WHERE order_code = %s AND tenant_id = %s
                  AND (%s != 'confirmed' OR %s = 'payment_link' OR payment_proof IS NOT NULL)
                RETURNING order_code, status, customer_phone, subtotal, currency
                """,
                (
                    new_status,
                    normalized_code,
                    tenant["tenant_id"],
                    new_status,
                    payment_mode,
                ),
            )
            order = cur.fetchone()
            conn.commit()

    if not order:
        if new_status == "confirmed" and payment_mode != "payment_link":
            with get_conn() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT 1
                        FROM sessions
                        WHERE order_code = %s AND tenant_id = %s
                        """,
                        (normalized_code, tenant["tenant_id"]),
                    )
                    exists = cur.fetchone()
            if exists:
                raise HTTPException(
                    status_code=409,
                    detail="Payment proof is required before this order can be approved.",
                )
        raise HTTPException(status_code=404, detail=f"Order {normalized_code} not found")

    if order.get("customer_phone"):
        phone_number_id = tenant.get("meta_phone_number_id") or None
        cust_msg = (
            f"Great news! Your order {normalized_code} has been confirmed."
            if new_status == "confirmed"
            else f"Update: Your order {normalized_code} could not be confirmed. Please contact support."
        )
        send_whatsapp_message(order["customer_phone"], cust_msg, phone_number_id)

    return {
        "order_code": order["order_code"],
        "status": order["status"],
        "customer_notified": bool(order.get("customer_phone")),
    }


@router.get("/orders")
def list_orders(tenant: dict = Depends(get_current_tenant)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    order_code,
                    session_id,
                    external_order_id,
                    items,
                    subtotal,
                    currency,
                    customer_phone,
                    customer_note,
                    delivery_address,
                    payment_proof,
                    payment_url,
                    status,
                    created_at,
                    updated_at
                FROM sessions
                WHERE tenant_id = %s
                ORDER BY created_at DESC
                LIMIT 200
                """,
                (tenant["tenant_id"],),
            )
            rows = cur.fetchall()

    return {"orders": rows}


@router.post("/checkout/sessions/{order_code}/approve")
def approve_order(order_code: str, tenant: dict = Depends(get_current_tenant)):
    return _update_order_status(order_code, "confirmed", tenant)


@router.post("/checkout/sessions/{order_code}/reject")
def reject_order(order_code: str, tenant: dict = Depends(get_current_tenant)):
    return _update_order_status(order_code, "rejected", tenant)


@router.delete("/orders/{order_code}")
def delete_rejected_order(order_code: str, tenant: dict = Depends(get_current_tenant)):
    normalized_code = order_code.strip().upper()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM sessions
                WHERE order_code = %s AND tenant_id = %s AND status = 'rejected'
                RETURNING order_code
                """,
                (normalized_code, tenant["tenant_id"]),
            )
            deleted_order = cur.fetchone()
            if not deleted_order:
                cur.execute(
                    """
                    SELECT status
                    FROM sessions
                    WHERE order_code = %s AND tenant_id = %s
                    """,
                    (normalized_code, tenant["tenant_id"]),
                )
                existing_order = cur.fetchone()
                if existing_order:
                    raise HTTPException(
                        status_code=409,
                        detail="Only rejected orders can be deleted.",
                    )
                raise HTTPException(
                    status_code=404,
                    detail=f"Rejected order {normalized_code} not found",
                )
            conn.commit()

    return {"order_code": normalized_code, "deleted": True}
