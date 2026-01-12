"""
Minimal Integration Example

This is the simplest way to integrate your agent with the eval tool.
Just add prompt_overrides to your existing API endpoint.
"""

from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional, Dict, Any, List

app = FastAPI()


# Your default prompts (hardcoded in your codebase)
SYSTEM_PROMPT = "You are a helpful assistant..."
EXTRACTION_PROMPT = "Extract the following fields..."


class AgentRequest(BaseModel):
    session_id: str
    message: str
    # Add this field to receive prompt overrides from eval tool
    prompt_overrides: Optional[Dict[str, str]] = None


class AgentResponse(BaseModel):
    assistant_message: str
    collected_fields: Dict[str, Any] = {}
    execution_trace: List[Dict[str, Any]] = []


@app.post("/api/test-run")
async def run_agent(request: AgentRequest):
    """
    Your existing agent endpoint - just add prompt_overrides handling.
    """

    # Use overrides if provided (test mode), otherwise use defaults
    system_prompt = (
        request.prompt_overrides.get("system_prompt", SYSTEM_PROMPT)
        if request.prompt_overrides
        else SYSTEM_PROMPT
    )

    extraction_prompt = (
        request.prompt_overrides.get("extraction_prompt", EXTRACTION_PROMPT)
        if request.prompt_overrides
        else EXTRACTION_PROMPT
    )

    # ... your existing agent logic using these prompts ...

    return AgentResponse(
        assistant_message="Hello! How can I help you?",
        collected_fields={"intent": "greeting"},
        execution_trace=[
            {"node": "classifier", "timestamp": "...", "message": "Classified intent"}
        ]
    )


# That's it! Your agent now works with the eval tool.
# When you run tests from the eval tool, it will send prompt_overrides
# with the prompts you've defined in the UI.
