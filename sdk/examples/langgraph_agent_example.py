"""
Example: Integrating a LangGraph Agent with the Eval Tool

This example shows how to make your LangGraph agent work with the eval tool
so that prompts can be tested from the eval UI before pushing to production.
"""

from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from langgraph.graph import StateGraph, END
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

# Import the eval SDK
from langgraph_eval import EvalClient, test_mode, get_prompt, get_all_prompts

app = FastAPI()

# -----------------------------------------------------------------------------
# 1. DEFINE YOUR DEFAULT PROMPTS (used in production)
# -----------------------------------------------------------------------------

DEFAULT_PROMPTS = {
    "system_prompt": """You are a helpful assistant that helps users with their requests.
Be concise and accurate in your responses.""",

    "extraction_prompt": """Extract the following information from the user's message:
- intent: What does the user want?
- entities: Any specific items, names, or values mentioned

Return your response as JSON.""",

    "validation_prompt": """Validate the extracted information and ensure it is complete.
If anything is missing, ask the user for clarification."""
}


# -----------------------------------------------------------------------------
# 2. DEFINE YOUR REQUEST/RESPONSE MODELS
# -----------------------------------------------------------------------------

class AgentRequest(BaseModel):
    """Request body for the agent API."""
    session_id: str
    message: str
    # For test mode - receives prompt overrides from eval tool
    prompt_overrides: Optional[Dict[str, str]] = None


class AgentResponse(BaseModel):
    """Response from the agent."""
    assistant_message: str
    collected_fields: Dict[str, Any] = {}
    execution_trace: List[Dict[str, Any]] = []


# -----------------------------------------------------------------------------
# 3. DEFINE YOUR LANGGRAPH AGENT
# -----------------------------------------------------------------------------

class AgentState(dict):
    """State for the LangGraph agent."""
    messages: List[Any]
    collected_fields: Dict[str, Any]
    execution_trace: List[Dict[str, Any]]


def create_agent(prompts: Dict[str, str]):
    """
    Create the LangGraph agent with the given prompts.

    Args:
        prompts: Dict of prompt_name -> prompt_content
    """
    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.7)

    def classifier_node(state: AgentState) -> AgentState:
        """Classify the user's intent."""
        system_prompt = prompts.get("system_prompt", DEFAULT_PROMPTS["system_prompt"])

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=state["messages"][-1])
        ]

        response = llm.invoke(messages)

        # Add to trace
        state["execution_trace"].append({
            "node": "classifier",
            "timestamp": "2024-01-01T00:00:00Z",
            "message": "Classified user intent"
        })

        state["messages"].append(response.content)
        return state

    def extractor_node(state: AgentState) -> AgentState:
        """Extract information from the message."""
        extraction_prompt = prompts.get("extraction_prompt", DEFAULT_PROMPTS["extraction_prompt"])

        messages = [
            SystemMessage(content=extraction_prompt),
            HumanMessage(content=state["messages"][0])  # Original user message
        ]

        response = llm.invoke(messages)

        # Parse extracted fields (simplified)
        state["collected_fields"] = {
            "intent": "user_request",
            "entities": []
        }

        state["execution_trace"].append({
            "node": "extractor",
            "timestamp": "2024-01-01T00:00:01Z",
            "message": "Extracted fields from message"
        })

        return state

    def responder_node(state: AgentState) -> AgentState:
        """Generate final response."""
        state["execution_trace"].append({
            "node": "responder",
            "timestamp": "2024-01-01T00:00:02Z",
            "message": "Generated response"
        })
        return state

    # Build the graph
    graph = StateGraph(AgentState)
    graph.add_node("classifier", classifier_node)
    graph.add_node("extractor", extractor_node)
    graph.add_node("responder", responder_node)

    graph.set_entry_point("classifier")
    graph.add_edge("classifier", "extractor")
    graph.add_edge("extractor", "responder")
    graph.add_edge("responder", END)

    return graph.compile()


# -----------------------------------------------------------------------------
# 4. CREATE THE API ENDPOINT
# -----------------------------------------------------------------------------

@app.post("/api/test-run", response_model=AgentResponse)
async def test_run(request: AgentRequest):
    """
    Run the agent - works in both production and test mode.

    When called from the eval tool, prompt_overrides will contain
    the prompts to use instead of the defaults.
    """

    # Determine which prompts to use
    if request.prompt_overrides:
        # TEST MODE: Use prompts from eval tool
        prompts = {**DEFAULT_PROMPTS, **request.prompt_overrides}
        print(f"[Test Mode] Using {len(request.prompt_overrides)} prompt overrides")
    else:
        # PRODUCTION MODE: Use default prompts
        prompts = DEFAULT_PROMPTS

    # Create and run the agent
    agent = create_agent(prompts)

    initial_state = {
        "messages": [request.message],
        "collected_fields": {},
        "execution_trace": []
    }

    result = agent.invoke(initial_state)

    return AgentResponse(
        assistant_message=result["messages"][-1] if result["messages"] else "",
        collected_fields=result.get("collected_fields", {}),
        execution_trace=result.get("execution_trace", [])
    )


# -----------------------------------------------------------------------------
# ALTERNATIVE: Using the SDK's context manager (recommended for complex agents)
# -----------------------------------------------------------------------------

# If you want automatic prompt fetching, use this pattern:

eval_client = EvalClient(
    eval_server="http://localhost:8000",
    project_id="my-project"
)


@app.post("/api/test-run-v2", response_model=AgentResponse)
async def test_run_v2(request: AgentRequest):
    """
    Alternative implementation using the SDK's test_mode context manager.
    """

    if request.prompt_overrides:
        # Use test_mode with overrides
        with test_mode(eval_client, prompt_overrides=request.prompt_overrides):
            # Inside this block, get_prompt() returns the override
            prompts = {
                "system_prompt": get_prompt("system_prompt", default=DEFAULT_PROMPTS["system_prompt"]),
                "extraction_prompt": get_prompt("extraction_prompt", default=DEFAULT_PROMPTS["extraction_prompt"]),
                "validation_prompt": get_prompt("validation_prompt", default=DEFAULT_PROMPTS["validation_prompt"]),
            }
            return await run_agent_with_prompts(request, prompts)
    else:
        # Production: use defaults
        return await run_agent_with_prompts(request, DEFAULT_PROMPTS)


async def run_agent_with_prompts(request: AgentRequest, prompts: Dict[str, str]) -> AgentResponse:
    """Helper to run agent with given prompts."""
    agent = create_agent(prompts)

    initial_state = {
        "messages": [request.message],
        "collected_fields": {},
        "execution_trace": []
    }

    result = agent.invoke(initial_state)

    return AgentResponse(
        assistant_message=result["messages"][-1] if result["messages"] else "",
        collected_fields=result.get("collected_fields", {}),
        execution_trace=result.get("execution_trace", [])
    )


# -----------------------------------------------------------------------------
# RUN THE SERVER
# -----------------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
