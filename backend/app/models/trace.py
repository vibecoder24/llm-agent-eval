"""Trace model for execution traces (Langfuse-inspired)."""

from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Any, Optional, Literal
from datetime import datetime


# ============================================
# Score/Annotation Models
# ============================================

class Score(BaseModel):
    """Score/evaluation for a trace or observation."""

    name: str = Field(..., description="Score name (e.g., 'accuracy', 'relevance', 'quality')")
    value: float = Field(..., description="Numeric score value")
    observation_id: Optional[str] = Field(None, description="Specific observation this score applies to")
    comment: Optional[str] = Field(None, description="Comment explaining the score")
    source: Literal["manual", "llm", "api", "automated"] = Field(default="manual", description="How the score was created")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    created_by: Optional[str] = Field(None, description="User who created the score")


class Annotation(BaseModel):
    """Human annotation/note on a trace."""

    content: str = Field(..., description="Annotation text")
    type: Literal["note", "issue", "question", "feedback"] = Field(default="note")
    observation_id: Optional[str] = Field(None, description="Specific observation this annotation applies to")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    created_by: Optional[str] = Field(None, description="User who created the annotation")


# ============================================
# Legacy Models (backward compatibility)
# ============================================

class ExecutionStep(BaseModel):
    """Single step in execution trace (legacy format)."""

    node: str = Field(..., description="Node name (e.g., Supervisor, QuestionAgent)")
    timestamp: datetime = Field(..., description="When this step occurred")
    current_field: Optional[str] = Field(None, description="Field being processed")
    newly_extracted: List[str] = Field(default_factory=list, description="Fields extracted in this step")
    missing_count: int = Field(..., description="Remaining missing fields")
    next_node: Optional[str] = Field(None, description="Next node to route to")
    message: Optional[str] = Field(None, description="Assistant message (truncated)")


class IntentState(BaseModel):
    """Final intent state after execution."""

    collected_fields: Dict[str, Any] = Field(default_factory=dict)
    missing_fields: List[str] = Field(default_factory=list)
    permit_queue: List[Dict[str, Any]] = Field(default_factory=list)
    project_id: Optional[str] = None


class ConversationTurn(BaseModel):
    """A single turn in a conversation."""

    turn: int = Field(..., description="Turn number (1-indexed)")
    user_message: str = Field(..., description="User message in this turn")
    assistant_message: str = Field(..., description="Assistant response in this turn")
    collected_fields: Dict[str, Any] = Field(default_factory=dict, description="Fields collected after this turn")


# ============================================
# Enhanced Trace Models
# ============================================

class UsageSummary(BaseModel):
    """Aggregated usage across all observations in a trace."""

    total_tokens: int = Field(default=0)
    prompt_tokens: int = Field(default=0)
    completion_tokens: int = Field(default=0)
    total_cost: Optional[float] = Field(None)
    generation_count: int = Field(default=0, description="Number of LLM generations")


class TraceCreate(BaseModel):
    """Schema for creating a trace."""

    # Core identification
    name: Optional[str] = Field(None, description="Trace name (e.g., 'permit_extraction', 'chat_completion')")
    session_id: str = Field(..., description="Unique session identifier")

    # User & environment tracking
    user_id: Optional[str] = Field(None, description="End user who triggered this trace")
    environment: Optional[str] = Field(None, description="Environment (production, staging, development)")
    release: Optional[str] = Field(None, description="Application release/version")

    # Input/Output
    input: Optional[Any] = Field(None, description="Trace input (first user message or request)")
    output: Optional[Any] = Field(None, description="Trace output (final response)")

    # Legacy fields (backward compatibility)
    user_message: Optional[str] = Field(None, description="User input (legacy)")
    assistant_message: Optional[str] = Field(None, description="Final assistant response (legacy)")
    execution_trace: Optional[List[ExecutionStep]] = Field(None, description="Legacy execution steps")
    intent_state: Optional[IntentState] = Field(None, description="Final state after execution (legacy)")

    # Timing
    start_time: Optional[datetime] = Field(None, description="When trace started")
    end_time: Optional[datetime] = Field(None, description="When trace ended")
    execution_time: Optional[float] = Field(None, description="Total execution time in seconds")

    # Metadata & filtering
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Custom key-value metadata")
    tags: List[str] = Field(default_factory=list, description="Tags for filtering")

    # Project & test linkage
    project_id: Optional[str] = Field(None, description="Project this trace belongs to")
    prompt_version: Optional[str] = Field(None, description="Prompt version used")
    test_case_id: Optional[str] = Field(None, description="Test case reference")
    test_type: Optional[str] = Field(None, description="Type of test: single_turn, multi_turn, or persona")

    # Multi-turn conversation support
    conversation_history: Optional[List[ConversationTurn]] = Field(None, description="Full conversation history")

    # Status
    status: Optional[Literal["success", "error", "pending"]] = Field(None, description="Trace status")
    status_message: Optional[str] = Field(None, description="Error message if status is error")


class TraceUpdate(BaseModel):
    """Schema for updating a trace."""

    name: Optional[str] = None
    output: Optional[Any] = None
    end_time: Optional[datetime] = None
    status: Optional[str] = None
    status_message: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    tags: Optional[List[str]] = None

    # Scores and annotations are added separately via dedicated endpoints


class Trace(TraceCreate):
    """Trace model with ID and computed fields."""

    id: str = Field(..., alias="_id", description="Trace ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Aggregated from observations (computed on read)
    usage: Optional[UsageSummary] = Field(None, description="Aggregated usage stats")
    observation_count: int = Field(default=0, description="Number of observations")

    # Scores and annotations
    scores: List[Score] = Field(default_factory=list, description="Evaluation scores")
    annotations: List[Annotation] = Field(default_factory=list, description="Human annotations/notes")

    # Computed latency
    latency_ms: Optional[float] = Field(None, description="Total latency in milliseconds")

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True,
        json_schema_extra={
            "example": {
                "_id": "trace_abc123",
                "name": "permit_extraction",
                "session_id": "session_123",
                "user_id": "user_456",
                "environment": "production",
                "input": "I need an HVAC permit for 123 Main St",
                "output": "I can help with that. What's the scope of work?",
                "metadata": {"source": "web_chat", "client_version": "2.1.0"},
                "tags": ["hvac", "extraction", "single_turn"],
                "status": "success",
                "execution_time": 2.5,
                "latency_ms": 2500,
                "usage": {
                    "total_tokens": 1500,
                    "prompt_tokens": 800,
                    "completion_tokens": 700,
                    "total_cost": 0.045,
                    "generation_count": 3
                },
                "observation_count": 5,
                "scores": [
                    {"name": "accuracy", "value": 0.95, "source": "llm"}
                ],
                "annotations": [
                    {"content": "Good extraction", "type": "note"}
                ],
                "created_at": "2025-01-01T10:00:00Z"
            }
        }
    )

    def model_dump(self, **kwargs):
        """Override to always include 'id' field."""
        data = super().model_dump(**kwargs)
        if '_id' in data and 'id' not in data:
            data['id'] = data['_id']
        return data


# ============================================
# Query/Filter Models
# ============================================

class TraceFilter(BaseModel):
    """Filters for querying traces."""

    project_id: Optional[str] = None
    session_id: Optional[str] = None
    user_id: Optional[str] = None
    environment: Optional[str] = None
    tags: Optional[List[str]] = None  # Match any of these tags
    status: Optional[str] = None
    name: Optional[str] = None

    # Time range
    start_time_gte: Optional[datetime] = None
    start_time_lte: Optional[datetime] = None

    # Pagination
    limit: int = Field(default=50, ge=1, le=200)
    offset: int = Field(default=0, ge=0)

    # Sorting
    order_by: str = Field(default="created_at")
    order_dir: Literal["asc", "desc"] = Field(default="desc")
