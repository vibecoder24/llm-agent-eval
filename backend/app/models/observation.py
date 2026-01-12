"""Observation models for LLM tracing (Langfuse-inspired)."""

from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Any, Optional, Literal
from datetime import datetime
from enum import Enum


class ObservationType(str, Enum):
    """Type of observation."""
    SPAN = "span"
    GENERATION = "generation"
    EVENT = "event"


class UsageDetails(BaseModel):
    """Token usage details for LLM calls."""
    input_tokens: Optional[int] = Field(None, description="Input/prompt tokens")
    output_tokens: Optional[int] = Field(None, description="Output/completion tokens")
    total_tokens: Optional[int] = Field(None, description="Total tokens (auto-calculated if not set)")
    cache_read_tokens: Optional[int] = Field(None, description="Tokens read from cache")
    cache_write_tokens: Optional[int] = Field(None, description="Tokens written to cache")

    def model_post_init(self, __context):
        """Auto-calculate total if not provided."""
        if self.total_tokens is None and (self.input_tokens or self.output_tokens):
            self.total_tokens = (self.input_tokens or 0) + (self.output_tokens or 0)


class CostDetails(BaseModel):
    """Cost tracking for LLM calls."""
    input_cost: Optional[float] = Field(None, description="Cost for input tokens")
    output_cost: Optional[float] = Field(None, description="Cost for output tokens")
    total_cost: Optional[float] = Field(None, description="Total cost")


class ModelParameters(BaseModel):
    """LLM model parameters."""
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    top_p: Optional[float] = None
    frequency_penalty: Optional[float] = None
    presence_penalty: Optional[float] = None
    stop: Optional[List[str]] = None
    response_format: Optional[Dict[str, Any]] = None


class ObservationBase(BaseModel):
    """Base observation (span) model."""

    name: str = Field(..., description="Name of the observation (e.g., 'extractor', 'tool_call')")
    type: ObservationType = Field(default=ObservationType.SPAN, description="Type of observation")

    # Timing
    start_time: datetime = Field(default_factory=datetime.utcnow, description="When observation started")
    end_time: Optional[datetime] = Field(None, description="When observation ended")

    # Hierarchy
    parent_observation_id: Optional[str] = Field(None, description="Parent observation for nesting")
    level: int = Field(default=0, description="Nesting level (0 = root)")

    # Content
    input: Optional[Any] = Field(None, description="Input to this observation")
    output: Optional[Any] = Field(None, description="Output from this observation")

    # Metadata & filtering
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Custom key-value metadata")

    # Status
    status: Optional[Literal["success", "error", "pending"]] = Field(None, description="Observation status")
    status_message: Optional[str] = Field(None, description="Error message if status is error")

    @property
    def latency_ms(self) -> Optional[float]:
        """Calculate latency in milliseconds."""
        if self.start_time and self.end_time:
            return (self.end_time - self.start_time).total_seconds() * 1000
        return None


class GenerationObservation(ObservationBase):
    """LLM generation observation with additional fields."""

    type: ObservationType = Field(default=ObservationType.GENERATION)

    # LLM specific
    model: Optional[str] = Field(None, description="Model used (e.g., 'gpt-4', 'claude-3-sonnet')")
    model_parameters: Optional[ModelParameters] = Field(None, description="Model parameters used")

    # Prompt/Completion (more specific than input/output)
    prompt: Optional[Any] = Field(None, description="Prompt sent to LLM (messages array or string)")
    completion: Optional[str] = Field(None, description="LLM response text")

    # Token usage & cost
    usage: Optional[UsageDetails] = Field(None, description="Token usage details")
    cost: Optional[CostDetails] = Field(None, description="Cost details")

    # Timing specifics
    completion_start_time: Optional[datetime] = Field(None, description="Time to first token (TTFT)")

    # Prompt management
    prompt_name: Optional[str] = Field(None, description="Name of prompt template used")
    prompt_version: Optional[str] = Field(None, description="Version of prompt template")

    @property
    def time_to_first_token_ms(self) -> Optional[float]:
        """Calculate time to first token in milliseconds."""
        if self.start_time and self.completion_start_time:
            return (self.completion_start_time - self.start_time).total_seconds() * 1000
        return None


class EventObservation(ObservationBase):
    """Point-in-time event observation."""

    type: ObservationType = Field(default=ObservationType.EVENT)
    end_time: Optional[datetime] = Field(None, description="Events don't have end time")


class ObservationCreate(BaseModel):
    """Schema for creating an observation."""

    trace_id: str = Field(..., description="Trace this observation belongs to")
    name: str
    type: ObservationType = ObservationType.SPAN

    # Timing
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None

    # Hierarchy
    parent_observation_id: Optional[str] = None
    level: int = 0

    # Content
    input: Optional[Any] = None
    output: Optional[Any] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)

    status: Optional[str] = None
    status_message: Optional[str] = None

    # Generation-specific (optional)
    model: Optional[str] = None
    model_parameters: Optional[Dict[str, Any]] = None
    prompt: Optional[Any] = None
    completion: Optional[str] = None
    usage: Optional[Dict[str, Any]] = None
    cost: Optional[Dict[str, Any]] = None
    completion_start_time: Optional[datetime] = None
    prompt_name: Optional[str] = None
    prompt_version: Optional[str] = None


class Observation(ObservationCreate):
    """Observation with ID."""

    id: str = Field(..., alias="_id")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True,
    )
