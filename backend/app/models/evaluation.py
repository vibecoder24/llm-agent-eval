"""Evaluation model."""

from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime


class EvaluationCriteria(BaseModel):
    """Evaluation criteria."""

    required_fields: Optional[List[str]] = None
    accuracy_threshold: Optional[float] = 0.8
    custom_criteria: Optional[Dict[str, Any]] = None


class TestResult(BaseModel):
    """Individual test result."""

    test_case_id: str
    test_case_name: str
    passed: bool
    score: float
    mismatches: List[Dict[str, Any]] = Field(default_factory=list)
    trace_id: Optional[str] = None


class EvaluationRun(BaseModel):
    """Single evaluation run."""

    timestamp: datetime = Field(default_factory=datetime.utcnow)
    results: List[TestResult] = Field(default_factory=list)
    overall_score: float = Field(..., description="Aggregate score (0-1)")
    prompt_version: Optional[str] = None
    passed_count: int = 0
    failed_count: int = 0


class EvaluationCreate(BaseModel):
    """Schema for creating an evaluation."""

    name: str = Field(..., description="Evaluation name")
    description: Optional[str] = Field(None, description="What this evaluates")
    eval_type: str = Field(
        ...,
        description="Type: field_extraction, routing_accuracy, response_quality, execution_efficiency"
    )
    criteria: EvaluationCriteria = Field(..., description="Evaluation criteria")
    test_case_ids: List[str] = Field(..., description="Test cases to run against")


class Evaluation(EvaluationCreate):
    """Evaluation model with ID and runs."""

    id: str = Field(..., alias="_id", description="Evaluation ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    runs: List[EvaluationRun] = Field(default_factory=list, description="Historical runs")

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "_id": "eval_123",
                "name": "Field Extraction Accuracy",
                "description": "Verify that fields are correctly extracted",
                "eval_type": "field_extraction",
                "criteria": {
                    "required_fields": ["permit_type", "address"],
                    "accuracy_threshold": 0.9
                },
                "test_case_ids": ["test_123", "test_456"],
                "created_at": "2025-01-01T10:00:00Z",
                "runs": [
                    {
                        "timestamp": "2025-01-01T11:00:00Z",
                        "results": [
                            {
                                "test_case_id": "test_123",
                                "test_case_name": "HVAC Basic",
                                "passed": True,
                                "score": 1.0,
                                "mismatches": []
                            }
                        ],
                        "overall_score": 0.95,
                        "prompt_version": "v1.0",
                        "passed_count": 19,
                        "failed_count": 1
                    }
                ]
            }
        }
