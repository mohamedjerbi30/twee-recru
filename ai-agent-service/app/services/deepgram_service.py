import base64
import binascii
import json
import logging
from pathlib import Path
from typing import Dict, List

import httpx

from app.config import settings


logger = logging.getLogger(__name__)


class DeepgramService:
    """
    Minimal Deepgram service holder for runtime capability checks.
    Audio proxy wiring can extend this class without leaking secrets to clients.
    """

    @property
    def enabled(self) -> bool:
        return bool(settings.DEEPGRAM_API_KEY)

    def _resolve_runtime_provider(self) -> Dict[str, str]:
        provider = {
            "provider": "deepgram",
            "version": settings.DEEPGRAM_VERSION,
            "model": settings.DEEPGRAM_MODEL,
        }

        config_path = Path(__file__).resolve().parent / "config.json"
        try:
            with config_path.open("r", encoding="utf-8") as config_file:
                payload = json.load(config_file)

            listen_provider = (
                payload.get("agent", {})
                .get("listen", {})
                .get("provider", {})
            )

            provider_type = str(listen_provider.get("type", "")).strip().lower()
            if provider_type and provider_type != "deepgram":
                return provider

            configured_version = str(listen_provider.get("version", "")).strip()
            configured_model = str(listen_provider.get("model", "")).strip()

            if configured_version:
                provider["version"] = configured_version
            if configured_model:
                provider["model"] = configured_model
        except (OSError, ValueError, TypeError, AttributeError):
            pass

        return provider

    def get_public_runtime(self) -> Dict[str, str]:
        provider = self._resolve_runtime_provider()
        return {
            "provider": provider["provider"],
            "version": provider["version"],
            "model": provider["model"],
            "enabled": "true" if self.enabled else "false",
        }

    def _candidate_models(self, language: str) -> List[str]:
        provider_model = str(self._resolve_runtime_provider().get("model", "")).strip()
        base_candidates = [provider_model, "nova-2", "nova"]

        # Keep deterministic ordering and remove duplicates/empties.
        deduplicated: List[str] = []
        for model in base_candidates:
            if model and model not in deduplicated:
                deduplicated.append(model)

        return deduplicated

    async def transcribe_audio_bytes(self, audio_bytes: bytes, mime_type: str = "audio/webm", language: str = "fr") -> str:
        if not self.enabled or not audio_bytes:
            return ""

        deepgram_language = "fr" if str(language).lower().startswith("fr") else "en"
        url = "https://api.deepgram.com/v1/listen"
        headers = {
            "Authorization": f"Token {settings.DEEPGRAM_API_KEY}",
            "Content-Type": mime_type or "audio/webm",
        }

        last_error: Exception | None = None

        async with httpx.AsyncClient(timeout=20.0) as client:
            for model in self._candidate_models(deepgram_language):
                params = {
                    "model": model,
                    "language": deepgram_language,
                    "smart_format": "true",
                    "punctuate": "true",
                }

                try:
                    response = await client.post(url, params=params, headers=headers, content=audio_bytes)
                    response.raise_for_status()
                    payload = response.json()
                except httpx.HTTPStatusError as exc:
                    last_error = exc
                    if exc.response.status_code == 400:
                        logger.warning("Deepgram rejected model '%s' (400). Trying fallback model...", model)
                        continue
                    raise

                channels = payload.get("results", {}).get("channels", [])
                if not channels:
                    return ""

                alternatives = channels[0].get("alternatives", [])
                if not alternatives:
                    return ""

                return str(alternatives[0].get("transcript", "")).strip()

        if last_error:
            raise last_error

        return ""

    async def transcribe_base64_audio(self, audio_base64: str, mime_type: str = "audio/webm", language: str = "fr") -> str:
        if not audio_base64:
            return ""

        try:
            audio_bytes = base64.b64decode(audio_base64, validate=True)
        except (binascii.Error, ValueError) as exc:
            logger.warning("Invalid base64 audio payload: %s", exc)
            return ""

        try:
            return await self.transcribe_audio_bytes(audio_bytes, mime_type=mime_type, language=language)
        except (httpx.HTTPError, ValueError) as exc:
            logger.error("Deepgram transcription failed: %s", exc)
            return ""


deepgram_service = DeepgramService()
