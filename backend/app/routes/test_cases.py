"""Test case API endpoints."""

from fastapi import APIRouter, HTTPException, Query, Depends, BackgroundTasks
from typing import List, Optional
from pydantic import BaseModel

from app.models.test_case import TestCase, TestCaseCreate, TestCaseUpdate
from app.db.repositories.test_case_repository import TestCaseRepository
from app.db.repositories.trace_repository import TraceRepository
from app.db.repositories.test_run_repository import TestRunRepository
from app.db.repositories.prompt_repository import PromptRepository
from app.db.connection import get_database
from app.services.test_runner import TestRunnerService, TestRunResult

router = APIRouter()


def get_test_case_repository() -> TestCaseRepository:
    """Dependency to get test case repository."""
    db = get_database()
    return TestCaseRepository(db)


def get_trace_repository() -> TraceRepository:
    """Dependency to get trace repository."""
    db = get_database()
    return TraceRepository(db)


def get_test_run_repository() -> TestRunRepository:
    """Dependency to get test run repository."""
    db = get_database()
    return TestRunRepository(db)


def get_prompt_repository() -> PromptRepository:
    """Dependency to get prompt repository."""
    db = get_database()
    return PromptRepository(db)


def get_test_runner(
    test_case_repo: TestCaseRepository = Depends(get_test_case_repository),
    trace_repo: TraceRepository = Depends(get_trace_repository),
    test_run_repo: TestRunRepository = Depends(get_test_run_repository),
    prompt_repo: PromptRepository = Depends(get_prompt_repository)
) -> TestRunnerService:
    """Dependency to get test runner service."""
    return TestRunnerService(
        trace_repo=trace_repo,
        test_case_repo=test_case_repo,
        test_run_repo=test_run_repo,
        prompt_repo=prompt_repo
    )


class RunTestRequest(BaseModel):
    """Request body for running a test case."""
    prompt_version: Optional[str] = None
    timeout: float = 60.0


class BatchRunRequest(BaseModel):
    """Request body for running multiple test cases."""
    test_case_ids: List[str]
    prompt_version: Optional[str] = None
    timeout: float = 60.0


@router.post("/test-cases", response_model=dict, status_code=201)
async def create_test_case(
    test_case: TestCaseCreate,
    repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """Create a new test case."""
    try:
        test_case_id = await repo.create(test_case)
        return {"id": test_case_id, "message": "Test case created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create test case: {str(e)}")


@router.get("/test-cases", response_model=List[TestCase])
async def list_test_cases(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    tags: Optional[str] = Query(None, description="Comma-separated tags"),
    search: Optional[str] = None,
    project_id: Optional[str] = None,
    repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """List test cases with optional filters and pagination."""
    try:
        tags_list = [tag.strip() for tag in tags.split(",")] if tags else None

        test_cases = await repo.list(
            skip=skip,
            limit=limit,
            tags=tags_list,
            search=search,
            project_id=project_id
        )
        return test_cases
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list test cases: {str(e)}")


@router.get("/test-cases/{test_case_id}", response_model=TestCase)
async def get_test_case(
    test_case_id: str,
    repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """Get a specific test case by ID."""
    test_case = await repo.get_by_id(test_case_id)
    if not test_case:
        raise HTTPException(status_code=404, detail="Test case not found")
    return test_case


@router.put("/test-cases/{test_case_id}", response_model=dict)
async def update_test_case(
    test_case_id: str,
    update: TestCaseUpdate,
    repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """Update a test case."""
    updated = await repo.update(test_case_id, update)
    if not updated:
        raise HTTPException(status_code=404, detail="Test case not found")
    return {"message": "Test case updated successfully"}


@router.delete("/test-cases/{test_case_id}", status_code=204)
async def delete_test_case(
    test_case_id: str,
    repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """Delete a test case."""
    deleted = await repo.delete(test_case_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Test case not found")
    return None


@router.get("/test-cases/tags/all", response_model=List[str])
async def get_all_tags(
    repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """Get all unique tags."""
    try:
        tags = await repo.get_all_tags()
        return tags
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get tags: {str(e)}")


@router.post("/test-cases/{test_case_id}/run", response_model=TestRunResult)
async def run_test_case(
    test_case_id: str,
    request: RunTestRequest = None,
    repo: TestCaseRepository = Depends(get_test_case_repository),
    runner: TestRunnerService = Depends(get_test_runner)
):
    """
    Run a single test case against the permit agent.

    Returns execution results including pass/fail status and field comparison.
    """
    # Get the test case
    test_case = await repo.get_by_id(test_case_id)
    if not test_case:
        raise HTTPException(status_code=404, detail="Test case not found")

    # Set defaults if request body not provided
    prompt_version = request.prompt_version if request else None
    timeout = request.timeout if request else 60.0

    # Run the test
    result = await runner.run_test_case(
        test_case=test_case,
        prompt_version=prompt_version,
        timeout=timeout
    )

    return result


@router.post("/test-cases/run-batch", response_model=List[TestRunResult])
async def run_batch_tests(
    request: BatchRunRequest,
    runner: TestRunnerService = Depends(get_test_runner)
):
    """
    Run multiple test cases against the permit agent.

    Returns results for all test cases.
    """
    if not request.test_case_ids:
        raise HTTPException(status_code=400, detail="No test case IDs provided")

    results = await runner.run_batch(
        test_case_ids=request.test_case_ids,
        prompt_version=request.prompt_version,
        timeout=request.timeout
    )

    return results


@router.post("/test-cases/run-all", response_model=List[TestRunResult])
async def run_all_tests(
    request: RunTestRequest = None,
    repo: TestCaseRepository = Depends(get_test_case_repository),
    runner: TestRunnerService = Depends(get_test_runner)
):
    """
    Run all test cases against the permit agent.

    Returns results for all test cases.
    """
    # Get all test cases
    test_cases = await repo.list(skip=0, limit=1000)

    if not test_cases:
        return []

    # Set defaults if request body not provided
    prompt_version = request.prompt_version if request else None
    timeout = request.timeout if request else 60.0

    # Run all tests
    results = await runner.run_batch(
        test_case_ids=[tc.id for tc in test_cases],
        prompt_version=prompt_version,
        timeout=timeout
    )

    return results
