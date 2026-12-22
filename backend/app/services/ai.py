"""
AI provider dispatcher.

This module presents the same interface as services/gemini.py and
services/grok.py — `generate`, `generate_json`, `user_message`,
`model_message`, `require_configured` — but delegates to whichever provider
is actually configured:

  1. If Gemini has a key, use Gemini.
  2. Otherwise, if Grok has a key, use Grok.
  3. If neither is configured, raise NotConfigured.

Routers import from here instead of directly from gemini or grok, so the
choice of model provider is made in exactly one place. Adding a third provider
later means adding one more elif here and nothing else in the routers.
"""

from __future__ import annotations

from typing import Any

from ..config import settings
from ..errors import NotConfigured, PublicError
from . import gemini, grok

# Re-export the message constructors — they are identical across providers.
Message = gemini.Message
user_message = gemini.user_message
model_message = gemini.model_message


def _providers() -> list[type[gemini] | type[grok]]:  # type: ignore[valid-type]
    """Configured providers in priority order (primary first, secondary fallback)."""
    order: list[type[gemini] | type[grok]] = []  # type: ignore[valid-type]
    if settings.gemini_configured:
        order.append(gemini)  # type: ignore[arg-type]
    if settings.grok_configured:
        order.append(grok)  # type: ignore[arg-type]
    return order


def require_configured() -> None:
    """Raise if no AI chat provider is configured at all."""
    if not settings.ai_configured:
        raise NotConfigured(
            "The AI tutor is not configured on this server. An administrator needs "
            "to set GEMINI_API_KEY or GROK_API_KEY in the backend environment.",
            code="ai_not_configured",
        )


async def generate(
    contents: list[Message],
    *,
    system: str | None = None,
    temperature: float = 0.4,
    max_output_tokens: int = 1200,
) -> str:
    require_configured()
    last_error: PublicError | None = None
    for provider in _providers():
        try:
            return await provider.generate(
                contents,
                system=system,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
            )
        except PublicError as exc:
            last_error = exc
    assert last_error is not None
    raise last_error


async def generate_json(
    contents: list[Message],
    schema: dict[str, Any],
    *,
    system: str | None = None,
    temperature: float = 0.2,
    max_output_tokens: int = 2048,
) -> Any:
    require_configured()
    last_error: PublicError | None = None
    for provider in _providers():
        try:
            return await provider.generate_json(
                contents,
                schema,
                system=system,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
            )
        except PublicError as exc:
            last_error = exc
    assert last_error is not None
    raise last_error


def provider_name() -> str:
    """The name of the provider that would be used right now (for health/logging)."""
    if settings.gemini_configured:
        return "gemini"
    if settings.grok_configured:
        return "grok"
    return "none"
