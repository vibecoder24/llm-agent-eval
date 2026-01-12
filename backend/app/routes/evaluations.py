"""Evaluation API endpoints."""

from fastapi import APIRouter, HTTPException, Query, Depends
from typing import List

from app.models.evaluation import Evaluation, EvaluationCreate, EvaluationRun
from app.db.repositories.evaluation_repository import EvaluationRepository
from app.db.connection import get_database

router = APIRouter()


def get_evaluation_repository() -> EvaluationRepository:
    """Dependency to get evaluation repository."""
    db = get_database()
    return EvaluationRepository(db)


@router.post("/evaluations", response_model=dict, status_code=201)
async def create_evaluation(
    evaluation: EvaluationCreate,
    repo: EvaluationRepository = Depends(get_evaluation_repository)
):
    """Create a new evaluation."""
    try:
        evaluation_id = await repo.create(evaluation)
        return {"id": evaluation_id, "message": "Evaluation created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create evaluation: {str(e)}")


@router.get("/evaluations", response_model=List[Evaluation])
async def list_evaluations(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    repo: EvaluationRepository = Depends(get_evaluation_repository)
):
    """List all evaluations."""
    try:
        evaluations = await repo.list(skip=skip, limit=limit)
        return evaluations
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list evaluations: {str(e)}")


@router.get("/evaluations/{evaluation_id}", response_model=Evaluation)
async def get_evaluation(
    evaluation_id: str,
    repo: EvaluationRepository = Depends(get_evaluation_repository)
):
    """Get a specific evaluation by ID."""
    evaluation = await repo.get_by_id(evaluation_id)
    if not evaluation:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    return evaluation


@router.delete("/evaluations/{evaluation_id}", status_code=204)
async def delete_evaluation(
    evaluation_id: str,
    repo: EvaluationRepository = Depends(get_evaluation_repository)
):
    """Delete an evaluation."""
    deleted = await repo.delete(evaluation_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    return None


# TODO: Implement evaluation execution endpoint
# @router.post("/evaluations/{evaluation_id}/run")
# async def run_evaluation(...):
#     """Run an evaluation against test cases."""
#     pass
