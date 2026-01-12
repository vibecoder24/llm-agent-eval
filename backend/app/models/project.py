"""Project model for multi-project support."""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class ProjectCreate(BaseModel):
    """Schema for creating a project."""

    name: str = Field(..., description="Project name")
    description: Optional[str] = Field(None, description="Project description")
    agent_endpoint: Optional[str] = Field(None, description="Agent API endpoint URL")
    tags: List[str] = Field(default_factory=list, description="Project tags")


class ProjectUpdate(BaseModel):
    """Schema for updating a project."""

    name: Optional[str] = None
    description: Optional[str] = None
    agent_endpoint: Optional[str] = None
    tags: Optional[List[str]] = None
    active: Optional[bool] = None


class Project(ProjectCreate):
    """Project model with ID and metadata."""

    id: str = Field(..., alias="_id", description="Project ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    active: bool = Field(default=True, description="Is project active")

    # Stats (updated periodically)
    trace_count: int = Field(default=0, description="Number of traces")
    test_case_count: int = Field(default=0, description="Number of test cases")
    prompt_count: int = Field(default=0, description="Number of prompts")

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "_id": "project_123",
                "name": "Permit Agent",
                "description": "Construction permit application agent",
                "agent_endpoint": "http://localhost:8080/api/test-run",
                "tags": ["permits", "langgraph"],
                "created_at": "2025-01-01T10:00:00Z",
                "updated_at": "2025-01-01T10:00:00Z",
                "active": True,
                "trace_count": 50,
                "test_case_count": 10,
                "prompt_count": 5
            }
        }
