"""
Sample LangGraph Agent - Information Extraction

This is a simple agent that demonstrates integration with the eval tool.
It extracts structured information from user messages.

Run with: python agent.py
"""

from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional, Dict, Any, List, TypedDict
from datetime import datetime
import json
import re
import os

# Try to import LangGraph, fall back to simple implementation if not available
try:
    from langgraph.graph import StateGraph, END
    LANGGRAPH_AVAILABLE = True
except ImportError:
    LANGGRAPH_AVAILABLE = False
    print("LangGraph not installed, using simple implementation")

try:
    from langchain_openai import ChatOpenAI
    from langchain_core.messages import SystemMessage, HumanMessage
    LANGCHAIN_AVAILABLE = True
except ImportError:
    LANGCHAIN_AVAILABLE = False
    print("LangChain not installed, using mock LLM")


app = FastAPI(title="Sample LangGraph Agent")

# =============================================================================
# DEFAULT PROMPTS (used when not in test mode)
# =============================================================================

DEFAULT_PROMPTS = {
    "system_prompt": """You are a helpful assistant that extracts structured information from user messages.

Your task is to identify and extract:
- Names (people, companies, products)
- Dates and times
- Locations (addresses, cities, countries)
- Numbers (quantities, prices, measurements)
- Intent (what the user wants to do)

Be accurate and only extract information that is explicitly stated.""",

    "extraction_prompt": """Extract structured information from the following message.

MESSAGE: {message}

Return a JSON object with these fields (only include fields that are present):
- names: list of names mentioned
- dates: list of dates/times mentioned
- locations: list of locations mentioned
- numbers: list of numbers with their context
- intent: the main intent of the message

Return ONLY valid JSON, no other text.""",

    "validation_prompt": """Validate the extracted information for accuracy.

Original message: {message}
Extracted data: {extracted}

Check if the extraction is accurate. Return the validated JSON or corrections."""
}


# =============================================================================
# REQUEST/RESPONSE MODELS
# =============================================================================

class AgentRequest(BaseModel):
    """Request body - compatible with eval tool."""
    session_id: str
    message: str
    prompt_version: Optional[str] = None
    prompt_overrides: Optional[Dict[str, str]] = None  # Key for test mode!


class AgentResponse(BaseModel):
    """Response body - compatible with eval tool."""
    assistant_message: str
    collected_fields: Dict[str, Any] = {}
    execution_trace: List[Dict[str, Any]] = []
    intent_state: Optional[Dict[str, Any]] = None


# =============================================================================
# SIMPLE STATE & EXTRACTION LOGIC
# =============================================================================

class AgentState(TypedDict):
    """State passed through the agent graph."""
    message: str
    prompts: Dict[str, str]
    extracted: Dict[str, Any]
    validated: Dict[str, Any]
    response: str
    trace: List[Dict[str, Any]]


def extract_with_regex(message: str) -> Dict[str, Any]:
    """Simple regex-based extraction as fallback."""
    result = {}

    # Extract names (capitalized words)
    names = re.findall(r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b', message)
    if names:
        result["names"] = list(set(names))

    # Extract dates
    dates = re.findall(r'\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}\b', message, re.IGNORECASE)
    if dates:
        result["dates"] = dates

    # Extract numbers with context
    numbers = re.findall(r'\$?[\d,]+(?:\.\d+)?(?:\s*(?:dollars|USD|items|units|people|days|hours|minutes))?', message)
    if numbers:
        result["numbers"] = [n.strip() for n in numbers if n.strip()]

    # Extract locations (simple pattern)
    locations = re.findall(r'\b(?:in|at|from|to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)', message)
    if locations:
        result["locations"] = list(set(locations))

    # Detect intent
    message_lower = message.lower()
    if any(w in message_lower for w in ['buy', 'purchase', 'order']):
        result["intent"] = "purchase"
    elif any(w in message_lower for w in ['book', 'reserve', 'schedule']):
        result["intent"] = "booking"
    elif any(w in message_lower for w in ['help', 'support', 'issue', 'problem']):
        result["intent"] = "support"
    elif any(w in message_lower for w in ['info', 'tell me', 'what is', 'how']):
        result["intent"] = "inquiry"
    else:
        result["intent"] = "general"

    return result


def extract_with_llm(message: str, prompt: str) -> Dict[str, Any]:
    """Extract using LLM if available."""
    if not LANGCHAIN_AVAILABLE:
        return extract_with_regex(message)

    try:
        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
        formatted_prompt = prompt.format(message=message)

        response = llm.invoke([
            SystemMessage(content="You are a JSON extraction assistant. Return only valid JSON."),
            HumanMessage(content=formatted_prompt)
        ])

        # Parse JSON from response
        content = response.content
        # Try to find JSON in the response
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            # Try to extract JSON from markdown code block
            match = re.search(r'```(?:json)?\s*([\s\S]*?)```', content)
            if match:
                return json.loads(match.group(1))
            return extract_with_regex(message)
    except Exception as e:
        print(f"LLM extraction failed: {e}, falling back to regex")
        return extract_with_regex(message)


# =============================================================================
# LANGGRAPH NODES
# =============================================================================

def classifier_node(state: AgentState) -> AgentState:
    """Classify the message type."""
    timestamp = datetime.utcnow().isoformat()

    message_lower = state["message"].lower()

    # Simple classification
    if "?" in state["message"]:
        msg_type = "question"
    elif any(w in message_lower for w in ["please", "can you", "could you", "i need", "i want"]):
        msg_type = "request"
    else:
        msg_type = "statement"

    state["trace"].append({
        "node": "classifier",
        "timestamp": timestamp,
        "message": f"Classified as: {msg_type}",
        "data": {"type": msg_type}
    })

    return state


def extractor_node(state: AgentState) -> AgentState:
    """Extract structured information from the message."""
    timestamp = datetime.utcnow().isoformat()

    # Use the prompt from prompts dict (either default or override)
    extraction_prompt = state["prompts"].get("extraction_prompt", DEFAULT_PROMPTS["extraction_prompt"])

    # Extract information
    extracted = extract_with_llm(state["message"], extraction_prompt)
    state["extracted"] = extracted

    state["trace"].append({
        "node": "extractor",
        "timestamp": timestamp,
        "message": f"Extracted {len(extracted)} fields",
        "data": {"fields": list(extracted.keys())}
    })

    return state


def validator_node(state: AgentState) -> AgentState:
    """Validate extracted information."""
    timestamp = datetime.utcnow().isoformat()

    # Simple validation - just copy for now
    state["validated"] = state["extracted"].copy()

    state["trace"].append({
        "node": "validator",
        "timestamp": timestamp,
        "message": "Validation complete",
        "data": {"validated_fields": len(state["validated"])}
    })

    return state


def responder_node(state: AgentState) -> AgentState:
    """Generate response based on extracted information."""
    timestamp = datetime.utcnow().isoformat()

    system_prompt = state["prompts"].get("system_prompt", DEFAULT_PROMPTS["system_prompt"])
    extracted = state["validated"]

    # Build response
    parts = ["I've analyzed your message and extracted the following information:"]

    if extracted.get("intent"):
        parts.append(f"\n- Intent: {extracted['intent']}")
    if extracted.get("names"):
        parts.append(f"\n- Names mentioned: {', '.join(extracted['names'])}")
    if extracted.get("dates"):
        parts.append(f"\n- Dates: {', '.join(extracted['dates'])}")
    if extracted.get("locations"):
        parts.append(f"\n- Locations: {', '.join(extracted['locations'])}")
    if extracted.get("numbers"):
        parts.append(f"\n- Numbers: {', '.join(str(n) for n in extracted['numbers'])}")

    if len(parts) == 1:
        parts.append("\nNo specific structured information was detected in your message.")

    parts.append("\n\nIs there anything specific you'd like me to help you with?")

    state["response"] = "".join(parts)

    state["trace"].append({
        "node": "responder",
        "timestamp": timestamp,
        "message": "Generated response",
        "data": {"response_length": len(state["response"])}
    })

    return state


def create_agent_graph(prompts: Dict[str, str]):
    """Create the LangGraph agent."""
    if not LANGGRAPH_AVAILABLE:
        return None

    graph = StateGraph(AgentState)

    graph.add_node("classifier", classifier_node)
    graph.add_node("extractor", extractor_node)
    graph.add_node("validator", validator_node)
    graph.add_node("responder", responder_node)

    graph.set_entry_point("classifier")
    graph.add_edge("classifier", "extractor")
    graph.add_edge("extractor", "validator")
    graph.add_edge("validator", "responder")
    graph.add_edge("responder", END)

    return graph.compile()


def run_simple_pipeline(message: str, prompts: Dict[str, str]) -> AgentState:
    """Run simple pipeline without LangGraph."""
    state: AgentState = {
        "message": message,
        "prompts": prompts,
        "extracted": {},
        "validated": {},
        "response": "",
        "trace": []
    }

    state = classifier_node(state)
    state = extractor_node(state)
    state = validator_node(state)
    state = responder_node(state)

    return state


# =============================================================================
# API ENDPOINT
# =============================================================================

@app.post("/api/test-run", response_model=AgentResponse)
async def run_agent(request: AgentRequest):
    """
    Run the agent - works with eval tool's test mode.

    When prompt_overrides is provided, uses those prompts instead of defaults.
    """

    # Determine which prompts to use
    if request.prompt_overrides:
        # TEST MODE: Merge overrides with defaults
        prompts = {**DEFAULT_PROMPTS, **request.prompt_overrides}
        print(f"\n[TEST MODE] Using {len(request.prompt_overrides)} prompt overrides:")
        for name in request.prompt_overrides.keys():
            print(f"  - {name}")
    else:
        # PRODUCTION MODE: Use defaults
        prompts = DEFAULT_PROMPTS.copy()

    # Run the agent
    if LANGGRAPH_AVAILABLE:
        agent = create_agent_graph(prompts)
        initial_state: AgentState = {
            "message": request.message,
            "prompts": prompts,
            "extracted": {},
            "validated": {},
            "response": "",
            "trace": []
        }
        result = agent.invoke(initial_state)
    else:
        result = run_simple_pipeline(request.message, prompts)

    return AgentResponse(
        assistant_message=result["response"],
        collected_fields=result["validated"],
        execution_trace=result["trace"],
        intent_state={
            "collected_fields": result["validated"],
            "missing_fields": [],
            "task_queue": []
        }
    )


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "langgraph_available": LANGGRAPH_AVAILABLE,
        "langchain_available": LANGCHAIN_AVAILABLE
    }


@app.get("/")
async def root():
    """Root endpoint with info."""
    return {
        "name": "Sample LangGraph Agent",
        "version": "1.0.0",
        "endpoints": {
            "/api/test-run": "POST - Run the agent",
            "/health": "GET - Health check"
        }
    }


# =============================================================================
# MAIN
# =============================================================================

if __name__ == "__main__":
    import uvicorn
    print("\n" + "="*60)
    print("Starting Sample LangGraph Agent")
    print("="*60)
    print(f"LangGraph available: {LANGGRAPH_AVAILABLE}")
    print(f"LangChain available: {LANGCHAIN_AVAILABLE}")
    print("="*60 + "\n")

    uvicorn.run(app, host="0.0.0.0", port=8080)
