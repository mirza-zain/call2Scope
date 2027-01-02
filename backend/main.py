from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import ALLOWED_ORIGINS
from db import get_conn
from routers import agent, auth, checkout, orders, tenant, waitlist, webhook, uploads

app = FastAPI(
    title="WARelay API",
    description="WhatsApp relay for AI voice-note project briefs & tracked store checkout",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(checkout.router)
app.include_router(agent.router)
app.include_router(orders.router)
app.include_router(tenant.router)
app.include_router(webhook.router)
app.include_router(waitlist.router)
app.include_router(uploads.router)


@app.get("/health")
def health_check():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
    return {"status": "ok", "database": "connected"}
