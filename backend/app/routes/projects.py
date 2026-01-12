"""Project API routes."""

from fastapi import APIRouter, HTTPException
from typing import List, Optional
from bson import ObjectId
from datetime import datetime

from app.models.project import Project, ProjectCreate, ProjectUpdate
from app.db.connection import get_database

router = APIRouter(prefix="/projects", tags=["projects"])


def serialize_project(project: dict) -> dict:
    """Convert MongoDB document to API response format."""
    if project:
        project["_id"] = str(project["_id"])
    return project


@router.get("", response_model=List[dict])
async def list_projects(
    active_only: bool = False,
    skip: int = 0,
    limit: int = 100
):
    """List all projects."""
    db = get_database()
    query = {}
    if active_only:
        query["active"] = True

    cursor = db.projects.find(query).sort("created_at", -1).skip(skip).limit(limit)
    projects = []
    async for project in cursor:
        projects.append(serialize_project(project))
    return projects


@router.post("", response_model=dict)
async def create_project(project: ProjectCreate):
    """Create a new project."""
    db = get_database()

    # Check for duplicate name
    existing = await db.projects.find_one({"name": project.name})
    if existing:
        raise HTTPException(status_code=400, detail="Project with this name already exists")

    project_dict = project.model_dump()
    project_dict["created_at"] = datetime.utcnow()
    project_dict["updated_at"] = datetime.utcnow()
    project_dict["active"] = True
    project_dict["trace_count"] = 0
    project_dict["test_case_count"] = 0
    project_dict["prompt_count"] = 0

    result = await db.projects.insert_one(project_dict)
    return {"id": str(result.inserted_id), "message": "Project created successfully"}


@router.get("/{project_id}", response_model=dict)
async def get_project(project_id: str):
    """Get a specific project."""
    db = get_database()

    try:
        project = await db.projects.find_one({"_id": ObjectId(project_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid project ID")

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Update stats
    project["trace_count"] = await db.traces.count_documents({"project_id": project_id})
    project["test_case_count"] = await db.test_cases.count_documents({"project_id": project_id})
    project["prompt_count"] = await db.prompts.count_documents({"project_id": project_id})

    return serialize_project(project)


@router.put("/{project_id}", response_model=dict)
async def update_project(project_id: str, update: ProjectUpdate):
    """Update a project."""
    db = get_database()

    try:
        existing = await db.projects.find_one({"_id": ObjectId(project_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid project ID")

    if not existing:
        raise HTTPException(status_code=404, detail="Project not found")

    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        update_data["updated_at"] = datetime.utcnow()
        await db.projects.update_one(
            {"_id": ObjectId(project_id)},
            {"$set": update_data}
        )

    return {"message": "Project updated successfully"}


@router.delete("/{project_id}", response_model=dict)
async def delete_project(project_id: str):
    """Delete a project and optionally its associated data."""
    db = get_database()

    try:
        existing = await db.projects.find_one({"_id": ObjectId(project_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid project ID")

    if not existing:
        raise HTTPException(status_code=404, detail="Project not found")

    # Delete the project
    await db.projects.delete_one({"_id": ObjectId(project_id)})

    # Note: Associated traces, test cases, prompts are NOT deleted
    # They will just have a project_id that no longer exists
    # This is intentional - data preservation

    return {"message": "Project deleted successfully"}


@router.get("/{project_id}/stats", response_model=dict)
async def get_project_stats(project_id: str):
    """Get detailed statistics for a project."""
    db = get_database()

    try:
        project = await db.projects.find_one({"_id": ObjectId(project_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid project ID")

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Compute stats
    trace_count = await db.traces.count_documents({"project_id": project_id})
    test_case_count = await db.test_cases.count_documents({"project_id": project_id})
    prompt_count = await db.prompts.count_documents({"project_id": project_id})

    # Get pass rate for test cases
    test_cases_cursor = db.test_cases.find({"project_id": project_id, "total_runs": {"$gt": 0}})
    test_cases = await test_cases_cursor.to_list(length=None)
    avg_pass_rate = 0
    if test_cases:
        avg_pass_rate = sum(tc.get("pass_rate", 0) for tc in test_cases) / len(test_cases)

    # Recent activity
    recent_traces_cursor = db.traces.find({"project_id": project_id}).sort("created_at", -1).limit(5)
    recent_traces = await recent_traces_cursor.to_list(length=5)

    return {
        "project_id": project_id,
        "trace_count": trace_count,
        "test_case_count": test_case_count,
        "prompt_count": prompt_count,
        "avg_pass_rate": round(avg_pass_rate * 100, 1),
        "recent_traces": [serialize_project(t) for t in recent_traces]
    }
