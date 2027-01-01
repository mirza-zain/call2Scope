import os
import cloudinary
import cloudinary.uploader
import cloudinary.api

from config import APP_ENV, IS_PRODUCTION

# Cloudinary configuration
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True,
)


def upload_payment_screenshot(file_data: bytes, filename: str) -> dict:
    """Upload a payment screenshot to Cloudinary."""
    try:
        result = cloudinary.uploader.upload(
            file_data,
            public_id=f"payments/{filename}",
            resource_type="image",
            folder="warelay_payments",
            overwrite=True,
        )
        return {
            "url": result["secure_url"],
            "public_id": result["public_id"],
            "width": result.get("width"),
            "height": result.get("height"),
            "format": result.get("format"),
            "size": result.get("bytes"),
        }
    except Exception as e:
        raise Exception(f"Cloudinary upload failed: {str(e)}")


def delete_payment_screenshot(public_id: str) -> bool:
    """Delete a payment screenshot from Cloudinary."""
    try:
        result = cloudinary.uploader.destroy(
            public_id,
            resource_type="image",
        )
        return result.get("result") == "ok"
    except Exception as e:
        raise Exception(f"Cloudinary delete failed: {str(e)}")


def get_payment_screenshot_url(public_id: str) -> str:
    """Get the URL for a payment screenshot from Cloudinary."""
    return cloudinary.CloudinaryImage(public_id).build_url(
        secure=True,
        transformation=[],
    )


def list_payment_screenshots() -> list:
    """List all payment screenshots in the warehouse."""
    try:
        result = cloudinary.api.resource(
            "warelay_payments/",
            resource_type="image",
        )
        return result.get("resources", [])
    except Exception as e:
        raise Exception(f"Cloudinary list failed: {str(e)}")