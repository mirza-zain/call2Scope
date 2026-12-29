import psycopg
from fastapi import HTTPException
from psycopg.rows import dict_row

from config import DATABASE_URL


def get_conn():
    if not DATABASE_URL:
        raise HTTPException(status_code=500, detail="DATABASE_URL is not configured")
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)