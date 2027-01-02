import os
from dotenv import load_dotenv

load_dotenv()

APP_ENV = os.getenv("APP_ENV", "development").lower()
IS_PRODUCTION = APP_ENV == "production"

DATABASE_URL = os.getenv("DATABASE_URL")

META_VERIFY_TOKEN = os.getenv("META_VERIFY_TOKEN", "c2s_verify_secret_123")
META_ACCESS_TOKEN = os.getenv("META_ACCESS_TOKEN")
META_PHONE_NUMBER_ID = os.getenv("META_PHONE_NUMBER_ID")
META_APP_SECRET = os.getenv("META_APP_SECRET")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
VERIFY_WEBHOOK_SIGNATURE = os.getenv(
    "VERIFY_WEBHOOK_SIGNATURE",
    "true" if IS_PRODUCTION else "false",
).lower() in ("1", "true", "yes")

JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-change-me-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", str(60 * 24 * 7)))
SESSION_COOKIE_NAME = "warelay_session"

# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME")
CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY")
CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET")

_default_origins = "https://warelayy.vercel.app,http://localhost:3000"
ALLOWED_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("ALLOWED_ORIGINS", _default_origins).split(",")
    if origin.strip()
]
