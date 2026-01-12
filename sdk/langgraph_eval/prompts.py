"""Prompt utilities for easy integration."""

from typing import Optional, Dict, Any
from .context import is_test_mode, get_current_client, get_prompt_override


def get_prompt(
    name: str,
    default: Optional[str] = None,
    version: Optional[str] = None
) -> Optional[str]:
    """
    Get a prompt by name.

    Behavior:
    - In test mode: Fetches from eval tool (or uses override if provided)
    - Outside test mode: Returns the default value

    This allows you to use the same code in production (with hardcoded defaults)
    and testing (with prompts from eval tool).

    Args:
        name: Prompt name/identifier
        default: Default prompt to use when not in test mode
        version: Specific version to fetch (default: active)

    Returns:
        Prompt content string, or default if not in test mode

    Example:
        # In your agent code
        system_prompt = get_prompt(
            "system_prompt",
            default="You are a helpful assistant..."
        )

        # In production: returns "You are a helpful assistant..."
        # In test mode: fetches from eval tool
    """
    if not is_test_mode():
        return default

    # Check for override first
    override = get_prompt_override(name)
    if override is not None:
        return override

    # Fetch from eval tool
    client = get_current_client()
    if client is None:
        return default

    prompt_config = client.get_prompt(name, version=version)
    if prompt_config is not None:
        return prompt_config.content

    return default


def get_all_prompts(defaults: Optional[Dict[str, str]] = None) -> Dict[str, str]:
    """
    Get all prompts.

    Behavior:
    - In test mode: Fetches all from eval tool, merged with defaults
    - Outside test mode: Returns defaults only

    Args:
        defaults: Default prompts to use when not in test mode

    Returns:
        Dict mapping prompt names to content

    Example:
        prompts = get_all_prompts(defaults={
            "system_prompt": "You are a helpful assistant...",
            "extraction_prompt": "Extract the following fields..."
        })
    """
    defaults = defaults or {}

    if not is_test_mode():
        return defaults.copy()

    client = get_current_client()
    if client is None:
        return defaults.copy()

    # Fetch from eval tool
    result = defaults.copy()

    try:
        fetched = client.get_all_prompts()
        for name, config in fetched.items():
            result[name] = config.content
    except Exception:
        pass

    return result


def get_prompt_with_params(
    name: str,
    default: Optional[str] = None,
    version: Optional[str] = None
) -> tuple[Optional[str], Dict[str, Any]]:
    """
    Get a prompt with its parameters (temperature, model, etc).

    Args:
        name: Prompt name/identifier
        default: Default prompt content
        version: Specific version to fetch

    Returns:
        Tuple of (prompt_content, parameters_dict)

    Example:
        content, params = get_prompt_with_params("system_prompt")
        # params might be {"temperature": 0.7, "model": "gpt-4"}
    """
    default_params: Dict[str, Any] = {}

    if not is_test_mode():
        return default, default_params

    client = get_current_client()
    if client is None:
        return default, default_params

    prompt_config = client.get_prompt(name, version=version)
    if prompt_config is not None:
        return prompt_config.content, prompt_config.parameters

    return default, default_params
