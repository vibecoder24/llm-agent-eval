"""Test case model."""

from pydantic import BaseModel, Field, model_validator
from typing import List, Dict, Any, Optional, Literal
from datetime import datetime


class Scenario(BaseModel):
    """Scenario definition for persona-based tests."""
    user_goal: str = Field(..., description="What the user wants to accomplish")
    available_info: Dict[str, Any] = Field(..., description="Information the simulated user has")
    custom_prompt: Optional[str] = Field(None, description="Custom system prompt for the simulated user (optional)")


class TestCaseCreate(BaseModel):
    """Schema for creating a test case."""

    name: str = Field(..., description="Test case name")
    description: Optional[str] = Field(None, description="What this tests")
    test_type: Literal["single_turn", "multi_turn", "persona"] = Field(
        default="single_turn",
        description="Type of test: single_turn (extraction), multi_turn (context retention), or persona (LLM-simulated customer)"
    )
    # For single_turn tests
    input_message: Optional[str] = Field(None, description="User message to test (single_turn)")
    # For multi_turn tests
    messages: Optional[List[str]] = Field(None, description="Sequence of user messages (multi_turn)")
    # For persona tests
    persona_id: Optional[Literal["easy", "difficult", "detailed", "upfront", "confused"]] = Field(
        None, description="Customer persona type (persona tests)"
    )
    scenario: Optional[Scenario] = Field(None, description="Scenario with user goal and available info (persona tests)")
    max_turns: int = Field(default=10, description="Maximum conversation turns (persona tests)")
    # Common
    expected_output: Dict[str, Any] = Field(..., description="Expected extracted fields")
    tags: List[str] = Field(default_factory=list, description="For organization")
    project_id: Optional[str] = Field(None, description="Project this test case belongs to")

    @model_validator(mode='after')
    def validate_test_type_fields(self):
        """Validate that the correct fields are provided for each test type."""
        if self.test_type == "single_turn":
            if not self.input_message:
                raise ValueError("input_message is required for single_turn tests")
        elif self.test_type == "multi_turn":
            if not self.messages or len(self.messages) == 0:
                raise ValueError("messages array is required for multi_turn tests")
        elif self.test_type == "persona":
            if not self.persona_id:
                raise ValueError("persona_id is required for persona tests")
            if not self.scenario:
                raise ValueError("scenario is required for persona tests")
        return self


class TestCaseUpdate(BaseModel):
    """Schema for updating a test case."""

    name: Optional[str] = None
    description: Optional[str] = None
    test_type: Optional[Literal["single_turn", "multi_turn", "persona"]] = None
    input_message: Optional[str] = None
    messages: Optional[List[str]] = None
    persona_id: Optional[Literal["easy", "difficult", "detailed", "upfront", "confused"]] = None
    scenario: Optional[Scenario] = None
    max_turns: Optional[int] = None
    expected_output: Optional[Dict[str, Any]] = None
    tags: Optional[List[str]] = None
    project_id: Optional[str] = None


class TestCase(TestCaseCreate):
    """Test case model with ID and execution stats."""

    id: str = Field(..., alias="_id", description="Test case ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_run: Optional[datetime] = Field(None, description="Last execution time")
    last_passed: Optional[bool] = Field(None, description="Did it pass last time?")
    last_trace_id: Optional[str] = Field(None, description="Reference to last trace")
    pass_rate: float = Field(default=0.0, description="Historical pass rate (0-1)")
    total_runs: int = Field(default=0, description="Total number of runs")
    passed_runs: int = Field(default=0, description="Number of passed runs")

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "_id": "test_123",
                "name": "HVAC Basic Extraction",
                "description": "Extract HVAC permit with basic details",
                "input_message": "I need to replace my 3-ton AC unit at 123 Main St",
                "expected_output": {
                    "permit_type": "HVAC",
                    "scope_of_work": "AC Replacement",
                    "ac_capacity_in_hp": "3.0",
                    "address": {"street": "123 Main St"}
                },
                "tags": ["hvac", "basic"],
                "created_at": "2025-01-01T10:00:00Z",
                "last_run": "2025-01-01T11:00:00Z",
                "last_passed": True,
                "last_trace_id": "trace_123",
                "pass_rate": 0.95,
                "total_runs": 20,
                "passed_runs": 19
            }
        }
