from fastapi import APIRouter, Depends

from auth import get_current_tenant
from db import get_conn

router = APIRouter(prefix="/v1/agent", tags=["Voice Agent"])


@router.get("/briefs")
def list_voice_briefs(tenant: dict = Depends(get_current_tenant)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT brief_id, customer_phone, transcript, brief, created_at
                FROM voice_briefs
                WHERE tenant_id = %s
                ORDER BY created_at DESC
                LIMIT 200
                """,
                (tenant["tenant_id"],),
            )
            briefs = cur.fetchall()

    return {"briefs": briefs}
