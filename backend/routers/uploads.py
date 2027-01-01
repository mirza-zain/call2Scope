import base64
from fastapi import APIRouter, Depends, HTTPException, Request

from auth import get_current_tenant, get_tenant
from services.cloudinary import (
    upload_payment_screenshot,
    delete_payment_screenshot,
    list_payment_screenshots,
)
from db import get_conn

router = APIRouter(prefix="/v1/upload", tags=["Cloudinary Upload"])


@router.post("/payment-screenshot")
async def upload_payment_screenshot_endpoint(
    request: Request,
    tenant: dict = Depends(get_current_tenant),
):
    """Upload a payment screenshot to Cloudinary.

    Expects multipart/form-data with 'file' field containing the image.
    Returns the Cloudinary URL and public_id.
    """
    plan_status = tenant.get("plan_status", "trial")
    if plan_status in ("suspended",):
        raise HTTPException(
            status_code=403,
            detail="API access suspended. Please send your payment screenshot to reactivate WARelay.",
        )

    file_data = None
    filename = "payment_screenshot"

    if request.headers.get("content-type", "").startswith("multipart/form-data"):
        form = await request.form()
        file = form.get("file")
        if file:
            file_data = await file.read()
            filename = file.filename or "payment_screenshot"
    else:
        body = await request.json()
        if body and body.get("file_base64"):
            try:
                file_data = base64.b64decode(body["file_base64"])
                filename = body.get("filename", "payment_screenshot") + ".jpg"
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid base64 data")

    if not file_data:
        raise HTTPException(
            status_code=400,
            detail="No file provided.",
        )

    try:
        result = upload_payment_screenshot(file_data, filename)

        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE tenants
                    SET payment_details = %s,
                        is_active = TRUE
                    WHERE tenant_id = %s
                    RETURNING *
                    """,
                    (result["url"], tenant["tenant_id"]),
                )
                updated = cur.fetchone()
                conn.commit()

        return {
            "status": "uploaded",
            "cloudinary_url": result["url"],
            "public_id": result["public_id"],
            "message": "Payment screenshot uploaded successfully.",
            "settings": {
                "payment_details": result["url"],
                "plan_status": "active",
                "is_active": True,
            },
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to upload to Cloudinary: {str(e)}",
        )


@router.get("/payment-screenshots")
def list_payment_screenshots_endpoint(tenant: dict = Depends(get_current_tenant)):
    """List all payment screenshots uploaded to Cloudinary."""
    try:
        screenshots = list_payment_screenshots()
        return {
            "status": "listed",
            "screenshots": screenshots,
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to list screenshots: {str(e)}",
        )


@router.delete("/payment-screenshot/{public_id}")
def delete_payment_screenshot_endpoint(
    public_id: str,
    tenant: dict = Depends(get_current_tenant),
):
    """Delete a payment screenshot from Cloudinary."""
    try:
        success = delete_payment_screenshot(public_id)
        if not success:
            raise HTTPException(status_code=404, detail="Screenshot not found")

        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE tenants
                    SET payment_details = NULL,
                        is_active = FALSE
                    WHERE tenant_id = %s
                    """,
                    (tenant["tenant_id"],),
                )
                conn.commit()

        return {
            "status": "deleted",
            "message": "Payment screenshot deleted successfully.",
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete screenshot: {str(e)}",
        )
