"""Prompt API endpoints."""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional

from app.models.prompt import Prompt, PromptCreate, PromptUpdate
from app.db.repositories.prompt_repository import PromptRepository
from app.db.connection import get_database

router = APIRouter()


def get_prompt_repository() -> PromptRepository:
    """Dependency to get prompt repository."""
    db = get_database()
    return PromptRepository(db)


@router.post("/prompts", response_model=dict, status_code=201)
async def create_prompt(
    prompt: PromptCreate,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Create a new prompt version."""
    try:
        prompt_id = await repo.create(prompt)
        return {"id": prompt_id, "message": "Prompt created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create prompt: {str(e)}")


@router.get("/prompts", response_model=List[Prompt])
async def list_prompts(
    project_id: Optional[str] = None,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """List all prompts."""
    try:
        prompts = await repo.list_all(project_id=project_id)
        return prompts
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list prompts: {str(e)}")


@router.get("/prompts/{name}/versions", response_model=List[Prompt])
async def get_prompt_versions(
    name: str,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Get all versions of a prompt."""
    try:
        versions = await repo.list_versions(name)
        return versions
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get versions: {str(e)}")


@router.get("/prompts/{name}/active", response_model=Prompt)
async def get_active_prompt(
    name: str,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Get active version of a prompt."""
    prompt = await repo.get_active(name)
    if not prompt:
        raise HTTPException(status_code=404, detail="No active version found")
    return prompt


@router.post("/prompts/{prompt_id}/activate", response_model=dict)
async def activate_prompt(
    prompt_id: str,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Activate a prompt version."""
    activated = await repo.activate(prompt_id)
    if not activated:
        raise HTTPException(status_code=404, detail="Prompt not found")
    return {"message": "Prompt activated successfully"}


@router.put("/prompts/{prompt_id}", response_model=dict)
async def update_prompt(
    prompt_id: str,
    update: PromptUpdate,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Update a prompt."""
    updated = await repo.update(prompt_id, update)
    if not updated:
        raise HTTPException(status_code=404, detail="Prompt not found")
    return {"message": "Prompt updated successfully"}


@router.delete("/prompts/{prompt_id}", status_code=204)
async def delete_prompt(
    prompt_id: str,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Delete a prompt."""
    deleted = await repo.delete(prompt_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Prompt not found")
    return None


@router.get("/prompts/by-id/{prompt_id}", response_model=Prompt)
async def get_prompt_by_id(
    prompt_id: str,
    repo: PromptRepository = Depends(get_prompt_repository)
):
    """Get a specific prompt by ID."""
    prompt = await repo.get_by_id(prompt_id)
    if not prompt:
        raise HTTPException(status_code=404, detail="Prompt not found")
    return prompt
