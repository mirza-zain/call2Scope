from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


def _clean_optional(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    cleaned = v.strip()
    return cleaned or None


class CartItem(BaseModel):
    sku: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=160)
    qty: int = Field(gt=0, le=1000, description="Quantity must be at least 1")
    unit_price: float = Field(ge=0, description="Price per unit")


class CreateSessionRequest(BaseModel):
    external_order_id: Optional[str] = Field(default=None, max_length=120)
    items: List[CartItem] = Field(min_length=1, max_length=100)
    currency: str = Field(default="PKR", min_length=3, max_length=8)
    customer_note: Optional[str] = Field(default=None, max_length=500)
    callback_url: Optional[str] = Field(default=None, max_length=500)
    payment_url: Optional[str] = Field(default=None, max_length=500)

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, v: str) -> str:
        return v.strip().upper()


class IncomingWebhook(BaseModel):
    customer_phone: str = Field(min_length=5, max_length=32)
    text: str = Field(min_length=1, max_length=2000)


class WaitlistRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    whatsapp_number: Optional[str] = Field(default=None, max_length=32)
    business_type: str = Field(default="ecommerce", max_length=32)

    @field_validator("name", "email")
    @classmethod
    def strip_required(cls, v: str) -> str:
        return v.strip()

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        lowered = v.lower()
        if "@" not in lowered or "." not in lowered.split("@")[-1]:
            raise ValueError("Please enter a valid email address")
        return lowered

    @field_validator("whatsapp_number")
    @classmethod
    def clean_phone(cls, v: Optional[str]) -> Optional[str]:
        return _clean_optional(v)

    @field_validator("business_type")
    @classmethod
    def validate_business_type(cls, v: str) -> str:
        allowed = {"ecommerce", "agency", "freelancer"}
        cleaned = v.strip().lower()
        return cleaned if cleaned in allowed else "ecommerce"


class SignupRequest(BaseModel):
    business_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=8, max_length=128)
    whatsapp_number: Optional[str] = Field(default=None, max_length=32)

    @field_validator("business_name")
    @classmethod
    def strip_business_name(cls, v: str) -> str:
        return v.strip()

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        lowered = v.strip().lower()
        if "@" not in lowered or "." not in lowered.split("@")[-1]:
            raise ValueError("Please enter a valid email address")
        return lowered

    @field_validator("whatsapp_number")
    @classmethod
    def clean_phone(cls, v: Optional[str]) -> Optional[str]:
        return _clean_optional(v)


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class TenantSettingsUpdateRequest(BaseModel):
    business_name: str = Field(min_length=2, max_length=120)
    whatsapp_number: Optional[str] = Field(default=None, max_length=32)
    meta_phone_number_id: Optional[str] = Field(default=None, max_length=64)
    meta_waba_id: Optional[str] = Field(default=None, max_length=64)
    payment_details: Optional[str] = Field(default=None, max_length=1500)
    owner_whatsapp_number: Optional[str] = Field(default=None, max_length=32)
    payment_mode: str = Field(default="manual_ss", max_length=24)
    workflow_mode: Optional[str] = Field(default=None, max_length=24)

    @field_validator("business_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip()

    @field_validator(
        "whatsapp_number",
        "meta_phone_number_id",
        "meta_waba_id",
        "payment_details",
        "owner_whatsapp_number",
    )
    @classmethod
    def clean_fields(cls, v: Optional[str]) -> Optional[str]:
        return _clean_optional(v)

    @field_validator("payment_mode")
    @classmethod
    def validate_payment_mode(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in ("manual_ss", "payment_link"):
            raise ValueError("payment_mode must be 'manual_ss' or 'payment_link'")
        return cleaned

    @field_validator("workflow_mode")
    @classmethod
    def validate_workflow_mode(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip().lower()
        if cleaned not in ("checkout", "voice_brief"):
            raise ValueError("workflow_mode must be 'checkout' or 'voice_brief'")
        return cleaned


class UpdatePaymentSettingsRequest(BaseModel):
    payment_mode: str = "manual_ss"  # 'manual_ss' | 'payment_link'
    bank_name: Optional[str] = None
    account_title: Optional[str] = None
    account_number: Optional[str] = None
    iban: Optional[str] = None


class ConnectWhatsAppRequest(BaseModel):
    code: str = Field(min_length=4, max_length=2048)
    waba_id: Optional[str] = Field(default=None, max_length=64)
    phone_number_id: Optional[str] = Field(default=None, max_length=64)

    @field_validator("code")
    @classmethod
    def strip_code(cls, v: str) -> str:
        return v.strip()

    @field_validator("waba_id", "phone_number_id")
    @classmethod
    def clean_meta_ids(cls, v: Optional[str]) -> Optional[str]:
        return _clean_optional(v)


class PaymentRequest(BaseModel):
    payment_mode: str = Field(default="manual_ss", max_length=24)
    payment_details: Optional[str] = Field(default=None, max_length=1500)
    bank_name: Optional[str] = None
    account_title: Optional[str] = None
    account_number: Optional[str] = None
    iban: Optional[str] = None


class ExpireApiKeyRequest(BaseModel):
    """Force API key expiration (admin/own-use only)."""
    reason: str = Field(default="payment_due")


class TenantPaymentStatus(BaseModel):
    plan_status: str
    is_trial: bool
    trial_ends_at: Optional[str]
    payment_due_at: Optional[str]
    api_expires_at: Optional[str]
    is_active: bool
