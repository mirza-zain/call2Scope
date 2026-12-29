from typing import List, Optional
from pydantic import BaseModel, Field


class CartItem(BaseModel):
    sku: str
    name: str
    qty: int = Field(gt=0, description="Quantity must be at least 1")
    unit_price: float = Field(ge=0, description="Price per unit")


class CreateSessionRequest(BaseModel):
    external_order_id: Optional[str] = None
    items: List[CartItem]
    currency: str = "PKR"
    customer_note: Optional[str] = None
    callback_url: Optional[str] = None
    payment_url: Optional[str] = None


class IncomingWebhook(BaseModel):
    customer_phone: str
    text: str


class WaitlistRequest(BaseModel):
    name: str
    email: str
    whatsapp_number: Optional[str] = None
    business_type: str = "ecommerce"


class UpdatePaymentSettingsRequest(BaseModel):
    payment_mode: str = "manual_ss"  # 'manual_ss' | 'payment_link'
    bank_name: Optional[str] = None
    account_title: Optional[str] = None
    account_number: Optional[str] = None
    iban: Optional[str] = None