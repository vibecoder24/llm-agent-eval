"""Context management for test mode."""

import contextvars
from contextlib import contextmanager
from typing import Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from .client import EvalClient

# Context variables for test mode
_test_mode: contextvars.ContextVar[bool] = contextvars.ContextVar("test_mode", default=False)
_current_client: contextvars.ContextVar[Optional["EvalClient"]] = contextvars.ContextVar("current_client", default=None)
_prompt_overrides: contextvars.ContextVar[dict] = contextvars.ContextVar("prompt_overrides", default={})


def is_test_mode() -> bool:
    """Check if currently in test mode."""
    return _test_mode.get()


def get_current_client() -> Optional["EvalClient"]:
    """Get the current EvalClient if in test mode."""
    return _current_client.get()


def get_prompt_override(name: str) -> Optional[str]:
    """Get a prompt override if set."""
    overrides = _prompt_overrides.get()
    return overrides.get(name)


@contextmanager
def test_mode(client: "EvalClient", prompt_overrides: Optional[dict] = None):
    """
    Context manager to enable test mode.

    When in test mode, get_prompt() will fetch prompts from the eval tool
    instead of returning None.

    Args:
        client: EvalClient instance to use for fetching prompts
        prompt_overrides: Optional dict of prompt_name -> prompt_content to use
                         instead of fetching from server

    Example:
        client = EvalClient(eval_server="http://localhost:8000")

        with test_mode(client):
            # Prompts will be fetched from eval tool
            prompt = get_prompt("system_prompt")

        # Outside test_mode, get_prompt returns None
        prompt = get_prompt("system_prompt")  # None

        # With overrides (for testing specific prompt content)
        with test_mode(client, prompt_overrides={"system_prompt": "Custom prompt..."}):
            prompt = get_prompt("system_prompt")  # Returns "Custom prompt..."
    """
    token_mode = _test_mode.set(True)
    token_client = _current_client.set(client)
    token_overrides = _prompt_overrides.set(prompt_overrides or {})

    try:
        yield
    finally:
        _test_mode.reset(token_mode)
        _current_client.reset(token_client)
        _prompt_overrides.reset(token_overrides)


def set_test_mode(enabled: bool, client: Optional["EvalClient"] = None, prompt_overrides: Optional[dict] = None):
    """
    Manually set test mode (for use without context manager).

    Note: Prefer using the test_mode() context manager when possible.

    Args:
        enabled: Whether to enable test mode
        client: EvalClient instance (required if enabled=True)
        prompt_overrides: Optional prompt overrides
    """
    _test_mode.set(enabled)
    _current_client.set(client if enabled else None)
    _prompt_overrides.set(prompt_overrides or {})
