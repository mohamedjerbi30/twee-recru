"""Security helpers for the AI Agent Service."""
import hashlib
import hmac
import logging
import time
from typing import Optional

import httpx
from fastapi import Header, HTTPException, status

from app.config import settings

logger = logging.getLogger(__name__)


async def require_internal_token(x_internal_token: Optional[str] = Header(default=None)) -> None:
    """Allow only trusted services (Core) to call internal endpoints such as /ai/analyze-cv."""
    expected = settings.INTERNAL_WEBHOOK_TOKEN
    if not expected:
        logger.error("INTERNAL_WEBHOOK_TOKEN is not configured; refusing internal call")
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Service not configured")

    if not x_internal_token or not hmac.compare_digest(x_internal_token, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")


_redis_client = None


def _get_redis():
    """Lazily create an async Redis client (REDIS_URL takes precedence over host/port)."""
    global _redis_client  # pylint: disable=global-statement
    if _redis_client is None:
        import redis.asyncio as redis  # pylint: disable=import-outside-toplevel

        if settings.REDIS_URL:
            _redis_client = redis.from_url(settings.REDIS_URL, socket_timeout=3)
        else:
            _redis_client = redis.Redis(
                host=settings.REDIS_HOST,
                port=settings.REDIS_PORT,
                password=settings.REDIS_PASSWORD,
                socket_timeout=3,
            )
    return _redis_client


async def _claim_with_dapr(key: str, ttl: int) -> bool:
    """Create the key through the Dapr state store; first write wins, so only one caller succeeds."""
    url = f"http://localhost:{settings.DAPR_HTTP_PORT}/v1.0/state/{settings.DAPR_STATE_STORE}"
    item = {
        "key": key,
        "value": "1",
        "options": {"concurrency": "first-write", "consistency": "strong"},
        "metadata": {"ttlInSeconds": str(ttl)},
    }
    async with httpx.AsyncClient(timeout=5.0) as client:
        # Without an ETag, some stores treat a write as "last write wins": check for the key first.
        existing = await client.get(f"{url}/{key}")
        existing.raise_for_status()
        if existing.status_code == 200 and existing.content:
            return False
        response = await client.post(url, json=[item])
    if response.status_code == 409 or "etag" in response.text.lower():
        return False
    response.raise_for_status()
    return True


async def _claim_with_redis(key: str, ttl: int) -> bool:
    return bool(await _get_redis().set(key, "1", nx=True, ex=ttl))


async def consume_interview_token(token: str, exp: Optional[int]) -> None:
    """
    Make the interview link single-use.

    The first WebSocket connection claims the token (SET NX); any later connection is refused.
    A disconnect already ends the interview (an "abandoned" report is sent), so one claim = one session.
    If Redis is unreachable the call fails open (logged), unless INTERVIEW_TOKEN_STRICT=true.
    """
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    ttl = max(int(exp - time.time()), 60) if exp else settings.INTERVIEW_TOKEN_EXPIRY_HOURS * 3600

    try:
        claim = _claim_with_dapr if settings.DAPR_ENABLED else _claim_with_redis
        claimed = await claim(f"interview:used:{token_hash}", ttl)
    except Exception as exc:  # pylint: disable=broad-exception-caught
        logger.error("State store unavailable, cannot enforce single-use interview token: %s", exc)
        if settings.INTERVIEW_TOKEN_STRICT:
            raise HTTPException(status_code=503, detail="Interview service temporarily unavailable") from exc
        return

    if not claimed:
        raise HTTPException(status_code=401, detail="This interview link has already been used")
