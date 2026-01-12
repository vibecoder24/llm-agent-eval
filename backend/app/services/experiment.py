"""
Experiment service for comparing prompt versions.

Allows running the same test cases with different prompts
and comparing results side-by-side.
"""

from typing import Dict, Any, List, Optional
from datetime import datetime
from pydantic import BaseModel

from app.services.test_runner import TestRunnerService, TestRunResult
from app.db.repositories.trace_repository import TraceRepository
from app.db.repositories.test_case_repository import TestCaseRepository
from app.db.repositories.prompt_repository import PromptRepository


class ExperimentResult(BaseModel):
    """Result of an experiment run."""

    experiment_id: str
    prompt_version: str
    test_results: List[TestRunResult]
    summary: Dict[str, Any]
    started_at: datetime
    completed_at: datetime


class ExperimentComparison(BaseModel):
    """Comparison between two experiment runs."""

    experiment_a: ExperimentResult
    experiment_b: ExperimentResult
    comparison: Dict[str, Any]


class ExperimentService:
    """Service for running and comparing experiments."""

    def __init__(
        self,
        trace_repo: TraceRepository,
        test_case_repo: TestCaseRepository,
        prompt_repo: Optional[PromptRepository] = None
    ):
        self.trace_repo = trace_repo
        self.test_case_repo = test_case_repo
        self.prompt_repo = prompt_repo
        self.test_runner = TestRunnerService(
            trace_repo=trace_repo,
            test_case_repo=test_case_repo
        )

    async def run_experiment(
        self,
        test_case_ids: List[str],
        prompt_version: str,
        experiment_id: Optional[str] = None,
        timeout: float = 60.0
    ) -> ExperimentResult:
        """
        Run an experiment with a specific prompt version.

        Args:
            test_case_ids: List of test case IDs to run
            prompt_version: Prompt version to use
            experiment_id: Optional experiment identifier
            timeout: Request timeout in seconds

        Returns:
            ExperimentResult with all test results and summary
        """
        import uuid
        experiment_id = experiment_id or f"exp_{uuid.uuid4().hex[:8]}"
        started_at = datetime.utcnow()

        # Run all test cases
        results = await self.test_runner.run_batch(
            test_case_ids=test_case_ids,
            prompt_version=prompt_version,
            timeout=timeout
        )

        completed_at = datetime.utcnow()

        # Calculate summary statistics
        summary = self._calculate_summary(results)

        return ExperimentResult(
            experiment_id=experiment_id,
            prompt_version=prompt_version,
            test_results=results,
            summary=summary,
            started_at=started_at,
            completed_at=completed_at
        )

    async def compare_experiments(
        self,
        test_case_ids: List[str],
        prompt_version_a: str,
        prompt_version_b: str,
        timeout: float = 60.0
    ) -> ExperimentComparison:
        """
        Run and compare two prompt versions.

        Args:
            test_case_ids: Test cases to run
            prompt_version_a: First prompt version
            prompt_version_b: Second prompt version
            timeout: Request timeout

        Returns:
            ExperimentComparison with detailed comparison
        """
        # Run both experiments
        exp_a = await self.run_experiment(
            test_case_ids=test_case_ids,
            prompt_version=prompt_version_a,
            experiment_id=f"exp_a_{prompt_version_a}",
            timeout=timeout
        )

        exp_b = await self.run_experiment(
            test_case_ids=test_case_ids,
            prompt_version=prompt_version_b,
            experiment_id=f"exp_b_{prompt_version_b}",
            timeout=timeout
        )

        # Compare results
        comparison = self._compare_results(exp_a, exp_b)

        return ExperimentComparison(
            experiment_a=exp_a,
            experiment_b=exp_b,
            comparison=comparison
        )

    def _calculate_summary(self, results: List[TestRunResult]) -> Dict[str, Any]:
        """Calculate summary statistics for experiment results."""
        if not results:
            return {
                "total_tests": 0,
                "passed": 0,
                "failed": 0,
                "pass_rate": 0.0,
                "avg_score": 0.0,
                "avg_execution_time": 0.0,
                "errors": 0
            }

        total = len(results)
        passed = sum(1 for r in results if r.passed)
        failed = total - passed
        errors = sum(1 for r in results if r.error)

        avg_score = sum(r.field_match_score for r in results) / total
        avg_time = sum(r.execution_time for r in results) / total

        # Calculate field-level stats
        all_matched = []
        all_mismatched = []
        all_missing = []

        for r in results:
            all_matched.extend(r.matched_fields)
            all_mismatched.extend(r.mismatched_fields)
            all_missing.extend(r.missing_fields)

        return {
            "total_tests": total,
            "passed": passed,
            "failed": failed,
            "pass_rate": passed / total if total > 0 else 0.0,
            "avg_score": avg_score,
            "avg_execution_time": avg_time,
            "errors": errors,
            "field_stats": {
                "total_matched": len(all_matched),
                "total_mismatched": len(all_mismatched),
                "total_missing": len(all_missing),
                "unique_mismatched_fields": list(set(all_mismatched)),
                "unique_missing_fields": list(set(all_missing))
            }
        }

    def _compare_results(
        self,
        exp_a: ExperimentResult,
        exp_b: ExperimentResult
    ) -> Dict[str, Any]:
        """Compare two experiment results."""
        summary_a = exp_a.summary
        summary_b = exp_b.summary

        # Calculate differences
        pass_rate_diff = summary_b["pass_rate"] - summary_a["pass_rate"]
        score_diff = summary_b["avg_score"] - summary_a["avg_score"]
        time_diff = summary_b["avg_execution_time"] - summary_a["avg_execution_time"]

        # Determine winner
        if pass_rate_diff > 0.05:
            winner = exp_b.prompt_version
        elif pass_rate_diff < -0.05:
            winner = exp_a.prompt_version
        else:
            # Tie on pass rate, use score
            if score_diff > 0.02:
                winner = exp_b.prompt_version
            elif score_diff < -0.02:
                winner = exp_a.prompt_version
            else:
                winner = "tie"

        # Compare individual test cases
        test_comparison = []
        results_a = {r.test_case_id: r for r in exp_a.test_results}
        results_b = {r.test_case_id: r for r in exp_b.test_results}

        for test_case_id in results_a:
            if test_case_id in results_b:
                r_a = results_a[test_case_id]
                r_b = results_b[test_case_id]

                test_comparison.append({
                    "test_case_id": test_case_id,
                    "version_a": {
                        "passed": r_a.passed,
                        "score": r_a.field_match_score,
                        "execution_time": r_a.execution_time
                    },
                    "version_b": {
                        "passed": r_b.passed,
                        "score": r_b.field_match_score,
                        "execution_time": r_b.execution_time
                    },
                    "score_diff": r_b.field_match_score - r_a.field_match_score,
                    "improved": r_b.passed and not r_a.passed,
                    "regressed": r_a.passed and not r_b.passed
                })

        improvements = sum(1 for t in test_comparison if t["improved"])
        regressions = sum(1 for t in test_comparison if t["regressed"])
        unchanged = len(test_comparison) - improvements - regressions

        return {
            "winner": winner,
            "summary_diff": {
                "pass_rate_diff": pass_rate_diff,
                "score_diff": score_diff,
                "time_diff": time_diff,
                "pass_rate_diff_pct": pass_rate_diff * 100,
                "score_diff_pct": score_diff * 100
            },
            "test_level": {
                "improvements": improvements,
                "regressions": regressions,
                "unchanged": unchanged,
                "details": test_comparison
            },
            "recommendation": self._generate_recommendation(
                pass_rate_diff, score_diff, time_diff, improvements, regressions
            )
        }

    def _generate_recommendation(
        self,
        pass_rate_diff: float,
        score_diff: float,
        time_diff: float,
        improvements: int,
        regressions: int
    ) -> str:
        """Generate a human-readable recommendation."""
        parts = []

        if pass_rate_diff > 0.1:
            parts.append(f"Version B shows significant improvement (+{pass_rate_diff*100:.1f}% pass rate)")
        elif pass_rate_diff < -0.1:
            parts.append(f"Version B shows significant regression ({pass_rate_diff*100:.1f}% pass rate)")
        elif abs(pass_rate_diff) < 0.02:
            parts.append("Pass rates are nearly identical")

        if regressions > 0:
            parts.append(f"Warning: {regressions} test(s) regressed")

        if improvements > 0:
            parts.append(f"{improvements} test(s) improved")

        if time_diff > 5:
            parts.append(f"Version B is {time_diff:.1f}s slower on average")
        elif time_diff < -5:
            parts.append(f"Version B is {abs(time_diff):.1f}s faster on average")

        return ". ".join(parts) if parts else "No significant differences observed"
