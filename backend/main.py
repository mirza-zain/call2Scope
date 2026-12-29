from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from db import get_conn
from routers import checkout, tenant, waitlist, webhook

app = FastAPI(
    title="WARelay API",
    description="WhatsApp relay for AI voice-note project briefs & tracked store checkout",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://192.168.0.109:3000",
        "https://warelayy.vercel.app/"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(checkout.router)
app.include_router(tenant.router)
app.include_router(webhook.router)
app.include_router(waitlist.router)


@app.get("/health")
def health_check():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
    return {"status": "ok", "database": "connected"}