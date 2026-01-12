"""Prompt model for version control."""

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime


class PromptParameters(BaseModel):
    """Prompt parameters."""

    temperature: Optional[float] = 0.7
    max_tokens: Optional[int] = 1000
    model: Optional[str] = "claude-3-sonnet-20240229"


class PromptCreate(BaseModel):
    """Schema for creating a prompt version."""

    name: str = Field(..., description="Prompt identifier (e.g., supervisor_routing)")
    prompt_type: str = Field(..., description="Type: supervisor, question_generator, extraction, etc.")
    content: str = Field(..., description="The actual prompt text")
    version: Optional[str] = Field(None, description="Version identifier (auto-generated if not provided)")
    description: Optional[str] = Field(None, description="Description of changes")
    parameters: Optional[PromptParameters] = Field(default_factory=PromptParameters)
    active: bool = Field(default=False, description="Is this the active version?")
    project_id: Optional[str] = Field(None, description="Project this prompt belongs to")


class PromptUpdate(BaseModel):
    """Schema for updating a prompt."""

    content: Optional[str] = None
    description: Optional[str] = None
    parameters: Optional[PromptParameters] = None
    active: Optional[bool] = None


class Prompt(PromptCreate):
    """Prompt model with ID and timestamp."""

    id: str = Field(..., alias="_id", description="Prompt ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "_id": "prompt_123",
                "name": "supervisor_routing",
                "prompt_type": "supervisor",
                "content": "You are a supervisor agent...",
                "version": "v1.0",
                "description": "Initial version",
                "parameters": {
                    "temperature": 0.7,
                    "max_tokens": 1000,
                    "model": "claude-3-sonnet-20240229"
                },
                "active": True,
                "created_at": "2025-01-01T10:00:00Z"
            }
        }
