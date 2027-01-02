from datetime import datetime, timezone


def as_utc(value: datetime | str) -> datetime:
    """Normalize datetime values from PostgreSQL or ISO strings to UTC-aware datetimes."""
    if isinstance(value, str):
        normalized = value.strip()
        if normalized.endswith("Z"):
            normalized = normalized[:-1] + "+00:00"
        value = datetime.fromisoformat(normalized)

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)
