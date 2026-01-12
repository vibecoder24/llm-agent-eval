"""Test run model for storing individual test execution results."""

from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Any, Optional
from datetime import datetime


class TestRunCreate(BaseModel):
    """Schema for creating a test run record."""

    test_case_id: str = Field(..., description="Reference to the test case")
    test_case_name: str = Field(..., description="Name of the test case (denormalized for quick access)")
    trace_id: Optional[str] = Field(None, description="Reference to the execution trace")
    prompt_version: Optional[str] = Field(None, description="Prompt version used")

    # Results
    passed: bool = Field(..., description="Whether the test passed")
    execution_time: float = Field(..., description="Execution time in seconds")
    field_match_score: float = Field(..., description="Score from 0-1 for field matching")

    # Field comparison details
    matched_fields: List[str] = Field(default_factory=list, description="Fields that matched expected")
    mismatched_fields: List[str] = Field(default_factory=list, description="Fields with wrong values")
    missing_fields: List[str] = Field(default_factory=list, description="Expected fields not found")
    extra_fields: List[str] = Field(default_factory=list, description="Unexpected fields found")

    # Actual vs Expected (for debugging)
    actual_output: Dict[str, Any] = Field(default_factory=dict, description="What the agent returned")
    expected_output: Dict[str, Any] = Field(default_factory=dict, description="What was expected")

    # Error info
    error: Optional[str] = Field(None, description="Error message if failed")

    # Metadata
    tags: List[str] = Field(default_factory=list, description="Tags from test case")
    test_type: str = Field(default="single_turn", description="Type of test run")


class TestRun(TestRunCreate):
    """Test run model with ID and timestamp."""

    id: str = Field(..., alias="_id", description="Test run ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True,
        json_schema_extra={
            "example": {
                "_id": "run_abc123",
                "test_case_id": "test_123",
                "test_case_name": "HVAC Basic Extraction",
                "trace_id": "trace_456",
                "prompt_version": "v1.0",
                "passed": True,
                "execution_time": 2.5,
                "field_match_score": 0.95,
                "matched_fields": ["permit_type", "address", "scope_of_work"],
                "mismatched_fields": [],
                "missing_fields": ["ac_capacity"],
                "extra_fields": [],
                "actual_output": {"permit_type": "HVAC", "address": "123 Main St"},
                "expected_output": {"permit_type": "HVAC", "address": "123 Main St", "ac_capacity": "3.0"},
                "error": None,
                "tags": ["hvac", "basic"],
                "test_type": "single_turn",
                "created_at": "2025-01-07T10:00:00Z"
            }
        }
    )

    def model_dump(self, **kwargs):
        """Override to always include 'id' field."""
        data = super().model_dump(**kwargs)
        if '_id' in data and 'id' not in data:
            data['id'] = data['_id']
        return data


class TestRunSummary(BaseModel):
    """Summary statistics for test runs."""

    total_runs: int = Field(default=0)
    passed_runs: int = Field(default=0)
    failed_runs: int = Field(default=0)
    pass_rate: float = Field(default=0.0)
    avg_execution_time: float = Field(default=0.0)
    avg_field_match_score: float = Field(default=0.0)
