"""Experiment API endpoints for prompt comparison."""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
from pydantic import BaseModel

from app.db.repositories.trace_repository import TraceRepository
from app.db.repositories.test_case_repository import TestCaseRepository
from app.db.repositories.prompt_repository import PromptRepository
from app.db.connection import get_database
from app.services.experiment import ExperimentService, ExperimentResult, ExperimentComparison

router = APIRouter()


def get_trace_repository() -> TraceRepository:
    """Dependency to get trace repository."""
    db = get_database()
    return TraceRepository(db)


def get_test_case_repository() -> TestCaseRepository:
    """Dependency to get test case repository."""
    db = get_database()
    return TestCaseRepository(db)


def get_prompt_repository() -> PromptRepository:
    """Dependency to get prompt repository."""
    db = get_database()
    return PromptRepository(db)


def get_experiment_service(
    trace_repo: TraceRepository = Depends(get_trace_repository),
    test_case_repo: TestCaseRepository = Depends(get_test_case_repository),
    prompt_repo: PromptRepository = Depends(get_prompt_repository)
) -> ExperimentService:
    """Dependency to get experiment service."""
    return ExperimentService(
        trace_repo=trace_repo,
        test_case_repo=test_case_repo,
        prompt_repo=prompt_repo
    )


class RunExperimentRequest(BaseModel):
    """Request body for running an experiment."""
    test_case_ids: List[str]
    prompt_version: str
    experiment_id: Optional[str] = None
    timeout: float = 60.0


class CompareExperimentsRequest(BaseModel):
    """Request body for comparing experiments."""
    test_case_ids: List[str]
    prompt_version_a: str
    prompt_version_b: str
    timeout: float = 60.0


class QuickCompareRequest(BaseModel):
    """Request for quick comparison using all test cases."""
    prompt_version_a: str
    prompt_version_b: str
    tags: Optional[List[str]] = None
    timeout: float = 60.0


@router.post("/experiments/run", response_model=ExperimentResult)
async def run_experiment(
    request: RunExperimentRequest,
    service: ExperimentService = Depends(get_experiment_service)
):
    """
    Run an experiment with a specific prompt version.

    This runs all specified test cases with the given prompt version
    and returns aggregated results.
    """
    if not request.test_case_ids:
        raise HTTPException(status_code=400, detail="No test case IDs provided")

    try:
        result = await service.run_experiment(
            test_case_ids=request.test_case_ids,
            prompt_version=request.prompt_version,
            experiment_id=request.experiment_id,
            timeout=request.timeout
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Experiment failed: {str(e)}")


@router.post("/experiments/compare", response_model=ExperimentComparison)
async def compare_experiments(
    request: CompareExperimentsRequest,
    service: ExperimentService = Depends(get_experiment_service)
):
    """
    Compare two prompt versions head-to-head.

    Runs the same test cases with both prompt versions and
    provides a detailed comparison of results.
    """
    if not request.test_case_ids:
        raise HTTPException(status_code=400, detail="No test case IDs provided")

    if request.prompt_version_a == request.prompt_version_b:
        raise HTTPException(
            status_code=400,
            detail="Prompt versions must be different for comparison"
        )

    try:
        comparison = await service.compare_experiments(
            test_case_ids=request.test_case_ids,
            prompt_version_a=request.prompt_version_a,
            prompt_version_b=request.prompt_version_b,
            timeout=request.timeout
        )
        return comparison
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")


@router.post("/experiments/quick-compare", response_model=ExperimentComparison)
async def quick_compare(
    request: QuickCompareRequest,
    service: ExperimentService = Depends(get_experiment_service),
    test_case_repo: TestCaseRepository = Depends(get_test_case_repository)
):
    """
    Quick comparison using all test cases or filtered by tags.

    Convenient endpoint for comparing prompts without specifying
    individual test case IDs.
    """
    if request.prompt_version_a == request.prompt_version_b:
        raise HTTPException(
            status_code=400,
            detail="Prompt versions must be different for comparison"
        )

    try:
        # Get all test cases (optionally filtered by tags)
        test_cases = await test_case_repo.list(
            skip=0,
            limit=1000,
            tags=request.tags
        )

        if not test_cases:
            raise HTTPException(
                status_code=404,
                detail="No test cases found"
            )

        test_case_ids = [tc.id for tc in test_cases]

        comparison = await service.compare_experiments(
            test_case_ids=test_case_ids,
            prompt_version_a=request.prompt_version_a,
            prompt_version_b=request.prompt_version_b,
            timeout=request.timeout
        )
        return comparison
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")
