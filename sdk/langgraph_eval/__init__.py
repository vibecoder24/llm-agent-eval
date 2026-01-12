"""
LangGraph Eval SDK - Easy integration for LangGraph agents with the Eval Tool.

Usage:
    from langgraph_eval import EvalClient, test_mode

    # Initialize the client
    client = EvalClient(
        eval_server="http://localhost:8000",
        project_id="my-project"
    )

    # In your agent, use test_mode to get prompts from eval tool when testing
    with test_mode(client):
        prompt = client.get_prompt("system_prompt")
        # Uses prompt from eval tool

    # Outside test_mode, returns None (use your default prompts)
    prompt = client.get_prompt("system_prompt")  # Returns None
"""

from .client import EvalClient
from .context import test_mode, is_test_mode, get_current_client
from .prompts import get_prompt, get_all_prompts

__version__ = "0.1.0"
__all__ = [
    "EvalClient",
    "test_mode",
    "is_test_mode",
    "get_current_client",
    "get_prompt",
    "get_all_prompts",
]
