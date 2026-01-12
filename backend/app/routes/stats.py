"""Statistics API endpoints."""

from fastapi import APIRouter, Depends
from datetime import datetime, timedelta

from app.db.repositories.trace_repository import TraceRepository
from app.db.repositories.test_case_repository import TestCaseRepository
from app.db.repositories.evaluation_repository import EvaluationRepository
from app.db.connection import get_database

router = APIRouter()


def get_trace_repository() -> TraceRepository:
    """Dependency to get trace repository."""
    db = get_database()
    return TraceRepository(db)


def get_test_case_repository() -> TestCaseRepository:
    """Dependency to get test case repository."""
    db = get_database()
    return TestCaseRepository(db)


def get_evaluation_repository() -> EvaluationRepository:
    """Dependency to get evaluation repository."""
    db = get_database()
    return EvaluationRepository(db)


@router.get("/stats")
async def get_overall_stats(
    trace_repo: TraceRepository = Depends(get_trace_repository),
    test_case_repo: TestCaseRepository = Depends(get_test_case_repository),
    eval_repo: EvaluationRepository = Depends(get_evaluation_repository)
):
    """Get overall statistics for the dashboard."""

    # Count totals
    total_traces = await trace_repo.count()
    total_test_cases = await test_case_repo.count()
    total_evaluations = await eval_repo.count()

    # Get test cases to calculate pass rate
    all_test_cases = await test_case_repo.list(limit=1000)
    total_runs = sum(tc.total_runs for tc in all_test_cases)
    passed_runs = sum(tc.passed_runs for tc in all_test_cases)
    overall_pass_rate = passed_runs / total_runs if total_runs > 0 else 0.0

    # Get recent traces for average execution time
    recent_traces = await trace_repo.list(limit=100)
    avg_execution_time = (
        sum(trace.execution_time for trace in recent_traces) / len(recent_traces)
        if recent_traces else 0.0
    )

    # Get trend data (last 7 days)
    seven_days_ago = datetime.utcnow() - timedelta(days=7)
    recent_test_cases = [tc for tc in all_test_cases if tc.last_run and tc.last_run >= seven_days_ago]

    return {
        "total_traces": total_traces,
        "total_test_cases": total_test_cases,
        "total_evaluations": total_evaluations,
        "overall_pass_rate": round(overall_pass_rate, 3),
        "avg_execution_time": round(avg_execution_time, 2),
        "total_runs": total_runs,
        "passed_runs": passed_runs,
        "failed_runs": total_runs - passed_runs,
        "recent_test_cases_count": len(recent_test_cases)
    }
