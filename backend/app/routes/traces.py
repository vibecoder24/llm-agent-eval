"""Trace API endpoints (Langfuse-inspired)."""

from fastapi import APIRouter, HTTPException, Query, Depends, Body
from typing import List, Optional, Dict, Any
from datetime import datetime

from app.models.trace import Trace, TraceCreate, TraceUpdate, TraceFilter, Score, Annotation
from app.models.observation import Observation, ObservationCreate
from app.db.repositories.trace_repository import TraceRepository
from app.db.connection import get_database

router = APIRouter()


def get_trace_repository() -> TraceRepository:
    """Dependency to get trace repository."""
    db = get_database()
    return TraceRepository(db)


# ============================================
# Trace CRUD Endpoints
# ============================================

@router.post("/traces", response_model=dict, status_code=201)
async def create_trace(
    trace: TraceCreate,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Create a new execution trace."""
    try:
        trace_id = await repo.create(trace)
        return {"id": trace_id, "message": "Trace created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create trace: {str(e)}")


@router.get("/traces/stats", response_model=Dict[str, Any])
async def get_trace_stats(
    project_id: Optional[str] = None,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Get aggregate statistics for traces."""
    try:
        stats = await repo.get_trace_stats(project_id)
        return stats
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get stats: {str(e)}")


@router.get("/traces/tags", response_model=List[str])
async def get_unique_tags(
    project_id: Optional[str] = None,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Get all unique tags used in traces."""
    try:
        tags = await repo.get_unique_tags(project_id)
        return tags
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get tags: {str(e)}")


@router.get("/traces", response_model=Dict[str, Any])
async def list_traces(
    # Pagination
    skip: int = Query(0, ge=0, alias="offset"),
    limit: int = Query(50, ge=1, le=200),
    # Filters
    project_id: Optional[str] = None,
    session_id: Optional[str] = None,
    user_id: Optional[str] = None,
    environment: Optional[str] = None,
    status: Optional[str] = None,
    name: Optional[str] = None,
    tags: Optional[str] = Query(None, description="Comma-separated tags"),
    # Time range
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    # Legacy params
    test_case_id: Optional[str] = None,
    prompt_version: Optional[str] = None,
    # Sorting
    order_by: str = Query("created_at", description="Field to sort by"),
    order_dir: str = Query("desc", description="Sort direction: asc or desc"),
    repo: TraceRepository = Depends(get_trace_repository)
):
    """List traces with advanced filtering and pagination."""
    try:
        # Parse tags
        tag_list = [t.strip() for t in tags.split(",")] if tags else None

        filter = TraceFilter(
            project_id=project_id,
            session_id=session_id,
            user_id=user_id,
            environment=environment,
            status=status,
            name=name,
            tags=tag_list,
            start_time_gte=start_date,
            start_time_lte=end_date,
            limit=limit,
            offset=skip,
            order_by=order_by,
            order_dir=order_dir,
        )

        traces, total = await repo.list_with_filter(filter)

        return {
            "traces": [t.model_dump() for t in traces],
            "total": total,
            "limit": limit,
            "offset": skip,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list traces: {str(e)}")


@router.get("/traces/{trace_id}", response_model=Trace)
async def get_trace(
    trace_id: str,
    include_observations: bool = Query(False, description="Include aggregated usage from observations"),
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Get a specific trace by ID."""
    trace = await repo.get_by_id(trace_id, include_observations=include_observations)
    if not trace:
        raise HTTPException(status_code=404, detail="Trace not found")
    return trace


@router.patch("/traces/{trace_id}", response_model=dict)
async def update_trace(
    trace_id: str,
    update: TraceUpdate,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Update a trace."""
    updated = await repo.update(trace_id, update)
    if not updated:
        raise HTTPException(status_code=404, detail="Trace not found")
    return {"message": "Trace updated successfully"}


@router.delete("/traces/{trace_id}", status_code=204)
async def delete_trace(
    trace_id: str,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Delete a trace and its observations."""
    deleted = await repo.delete(trace_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Trace not found")
    return None


# ============================================
# Scores & Annotations
# ============================================

@router.post("/traces/{trace_id}/scores", response_model=dict, status_code=201)
async def add_score(
    trace_id: str,
    score: Score,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Add a score/evaluation to a trace."""
    added = await repo.add_score(trace_id, score)
    if not added:
        raise HTTPException(status_code=404, detail="Trace not found")
    return {"message": "Score added successfully"}


@router.post("/traces/{trace_id}/annotations", response_model=dict, status_code=201)
async def add_annotation(
    trace_id: str,
    annotation: Annotation,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Add an annotation/note to a trace."""
    added = await repo.add_annotation(trace_id, annotation)
    if not added:
        raise HTTPException(status_code=404, detail="Trace not found")
    return {"message": "Annotation added successfully"}


@router.put("/traces/{trace_id}/tags", response_model=dict)
async def update_tags(
    trace_id: str,
    tags: List[str] = Body(..., embed=True),
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Update tags on a trace."""
    updated = await repo.update_tags(trace_id, tags)
    if not updated:
        raise HTTPException(status_code=404, detail="Trace not found")
    return {"message": "Tags updated successfully"}


@router.patch("/traces/{trace_id}/metadata", response_model=dict)
async def update_metadata(
    trace_id: str,
    metadata: Dict[str, Any] = Body(...),
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Merge metadata on a trace."""
    updated = await repo.update_metadata(trace_id, metadata)
    if not updated:
        raise HTTPException(status_code=404, detail="Trace not found")
    return {"message": "Metadata updated successfully"}


# ============================================
# Observations
# ============================================

@router.post("/observations", response_model=dict, status_code=201)
async def create_observation(
    observation: ObservationCreate,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Create an observation (span, generation, or event)."""
    try:
        obs_id = await repo.create_observation(observation)
        return {"id": obs_id, "message": "Observation created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create observation: {str(e)}")


@router.get("/traces/{trace_id}/observations", response_model=List[Observation])
async def list_observations(
    trace_id: str,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """List all observations for a trace."""
    observations = await repo.list_observations(trace_id)
    return observations


@router.get("/observations/{observation_id}", response_model=Observation)
async def get_observation(
    observation_id: str,
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Get a specific observation by ID."""
    observation = await repo.get_observation(observation_id)
    if not observation:
        raise HTTPException(status_code=404, detail="Observation not found")
    return observation


@router.patch("/observations/{observation_id}", response_model=dict)
async def update_observation(
    observation_id: str,
    update: Dict[str, Any] = Body(...),
    repo: TraceRepository = Depends(get_trace_repository)
):
    """Update an observation (e.g., set end_time, output, usage)."""
    updated = await repo.update_observation(observation_id, update)
    if not updated:
        raise HTTPException(status_code=404, detail="Observation not found")
    return {"message": "Observation updated successfully"}
