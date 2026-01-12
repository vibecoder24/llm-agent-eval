"""Test run API endpoints for viewing test execution history."""

from fastapi import APIRouter, HTTPException, Query, Depends
from typing import List, Optional
from datetime import datetime

from app.models.test_run import TestRun, TestRunSummary
from app.db.repositories.test_run_repository import TestRunRepository
from app.db.connection import get_database

router = APIRouter()


def get_test_run_repository() -> TestRunRepository:
    """Dependency to get test run repository."""
    db = get_database()
    return TestRunRepository(db)


@router.get("/test-runs", response_model=List[TestRun])
async def list_test_runs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    test_case_id: Optional[str] = None,
    passed: Optional[bool] = None,
    prompt_version: Optional[str] = None,
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """
    List test runs with optional filters.

    Filter by test_case_id to see all runs for a specific test case.
    Filter by passed=true or passed=false to see only passing or failing runs.
    Filter by prompt_version to see runs with a specific prompt version.
    """
    try:
        runs = await repo.list(
            skip=skip,
            limit=limit,
            test_case_id=test_case_id,
            passed=passed,
            prompt_version=prompt_version
        )
        return runs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list test runs: {str(e)}")


@router.get("/test-runs/summary", response_model=TestRunSummary)
async def get_test_runs_summary(
    test_case_id: Optional[str] = None,
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """
    Get summary statistics for test runs.

    Optionally filter by test_case_id to get summary for a specific test case.
    """
    try:
        summary = await repo.get_summary(test_case_id=test_case_id)
        return summary
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get summary: {str(e)}")


@router.get("/test-runs/recent", response_model=List[TestRun])
async def get_recent_test_runs(
    limit: int = Query(10, ge=1, le=50),
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """Get the most recent test runs."""
    try:
        runs = await repo.get_recent_runs(limit=limit)
        return runs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get recent runs: {str(e)}")


@router.get("/test-runs/by-test-case/{test_case_id}", response_model=List[TestRun])
async def get_runs_by_test_case(
    test_case_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """Get all test runs for a specific test case."""
    try:
        runs = await repo.list_by_test_case(
            test_case_id=test_case_id,
            skip=skip,
            limit=limit
        )
        return runs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get runs: {str(e)}")


@router.get("/test-runs/by-prompt/{prompt_version}", response_model=List[TestRun])
async def get_runs_by_prompt_version(
    prompt_version: str,
    limit: int = Query(50, ge=1, le=100),
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """Get all test runs for a specific prompt version."""
    try:
        runs = await repo.get_runs_by_prompt_version(
            prompt_version=prompt_version,
            limit=limit
        )
        return runs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get runs: {str(e)}")


@router.get("/test-runs/{run_id}", response_model=TestRun)
async def get_test_run(
    run_id: str,
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """Get a specific test run by ID."""
    run = await repo.get_by_id(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    return run


@router.delete("/test-runs/{run_id}", status_code=204)
async def delete_test_run(
    run_id: str,
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """Delete a specific test run."""
    deleted = await repo.delete(run_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Test run not found")
    return None


@router.delete("/test-runs/by-test-case/{test_case_id}", response_model=dict)
async def delete_runs_by_test_case(
    test_case_id: str,
    repo: TestRunRepository = Depends(get_test_run_repository)
):
    """Delete all test runs for a specific test case."""
    count = await repo.delete_by_test_case(test_case_id)
    return {"deleted_count": count, "message": f"Deleted {count} test runs"}
