"""
Evaluators for assessing agent performance.

Includes:
- Field Extraction Evaluator: Verify fields are correctly extracted
- Routing Accuracy Evaluator: Validate routing decisions
- Response Quality Evaluator: LLM-as-Judge for response quality
- Execution Efficiency Evaluator: Track execution metrics
- Hallucination Evaluator: Detect fabricated information
- Relevance Evaluator: Assess response relevance
"""

import os
import json
import httpx
from typing import Dict, Any, List, Optional
from pydantic import BaseModel
from datetime import datetime

from app.config import settings


class EvaluationScore(BaseModel):
    """Score from an evaluation."""

    evaluator_name: str
    score: float  # 0.0 to 1.0
    passed: bool
    details: Dict[str, Any]
    timestamp: datetime = None

    def __init__(self, **data):
        if data.get("timestamp") is None:
            data["timestamp"] = datetime.utcnow()
        super().__init__(**data)


class FieldExtractionEvaluator:
    """
    Evaluator for field extraction accuracy.

    Compares extracted fields against expected values with
    support for partial matching and type coercion.
    """

    def __init__(self, pass_threshold: float = 0.8, strict_mode: bool = False):
        """
        Args:
            pass_threshold: Minimum score to pass (default 0.8)
            strict_mode: If True, require exact matches (default False)
        """
        self.pass_threshold = pass_threshold
        self.strict_mode = strict_mode

    def evaluate(
        self,
        actual: Dict[str, Any],
        expected: Dict[str, Any],
        required_fields: Optional[List[str]] = None
    ) -> EvaluationScore:
        """
        Evaluate field extraction accuracy.

        Args:
            actual: Actually extracted fields
            expected: Expected field values
            required_fields: Fields that must be present (all if None)

        Returns:
            EvaluationScore with detailed breakdown
        """
        comparison = compare_fields(actual, expected, strict=self.strict_mode)

        # Check required fields
        required = required_fields or list(expected.keys())
        required_missing = [f for f in required if f in comparison["missing"]]
        required_mismatched = [f for f in required if f in comparison["mismatched"]]

        # Calculate weighted score
        total_expected = len(expected)
        if total_expected == 0:
            score = 1.0
        else:
            score = len(comparison["matched"]) / total_expected

        # Penalize required field issues
        if required_missing or required_mismatched:
            penalty = (len(required_missing) + len(required_mismatched)) / len(required)
            score = max(0, score - penalty * 0.5)

        passed = score >= self.pass_threshold and len(required_missing) == 0

        return EvaluationScore(
            evaluator_name="FieldExtractionEvaluator",
            score=score,
            passed=passed,
            details={
                "matched_fields": comparison["matched"],
                "mismatched_fields": comparison["mismatched"],
                "missing_fields": comparison["missing"],
                "extra_fields": comparison["extra"],
                "required_missing": required_missing,
                "required_mismatched": required_mismatched,
                "field_details": comparison["field_details"]
            }
        )


class RoutingAccuracyEvaluator:
    """
    Evaluator for agent routing decisions.

    Validates that the agent routes to appropriate nodes
    based on the current state.
    """

    def __init__(self, pass_threshold: float = 0.9):
        self.pass_threshold = pass_threshold

    def evaluate(
        self,
        execution_trace: List[Dict[str, Any]],
        expected_flow: Optional[List[str]] = None
    ) -> EvaluationScore:
        """
        Evaluate routing decisions in the execution trace.

        Args:
            execution_trace: List of execution steps
            expected_flow: Optional expected node sequence

        Returns:
            EvaluationScore with routing analysis
        """
        if not execution_trace:
            return EvaluationScore(
                evaluator_name="RoutingAccuracyEvaluator",
                score=0.0,
                passed=False,
                details={"error": "Empty execution trace"}
            )

        # Extract node sequence
        node_sequence = [step.get("node") for step in execution_trace]

        # Check for routing issues
        issues = []

        # Issue: Excessive looping (same node more than 3 times in a row)
        consecutive_count = 1
        for i in range(1, len(node_sequence)):
            if node_sequence[i] == node_sequence[i - 1]:
                consecutive_count += 1
                if consecutive_count > 3:
                    issues.append(f"Excessive consecutive calls to {node_sequence[i]}")
            else:
                consecutive_count = 1

        # Issue: Missing required nodes
        required_nodes = {"Supervisor"}
        missing_nodes = required_nodes - set(node_sequence)
        for node in missing_nodes:
            issues.append(f"Missing required node: {node}")

        # Issue: Invalid transitions (if we had a state machine)
        # This would require defining valid transitions

        # Calculate score
        if expected_flow:
            # Compare against expected flow
            matches = sum(1 for a, e in zip(node_sequence, expected_flow) if a == e)
            score = matches / max(len(expected_flow), len(node_sequence))
        else:
            # Score based on issues found
            score = max(0, 1.0 - len(issues) * 0.2)

        passed = score >= self.pass_threshold

        return EvaluationScore(
            evaluator_name="RoutingAccuracyEvaluator",
            score=score,
            passed=passed,
            details={
                "node_sequence": node_sequence,
                "expected_flow": expected_flow,
                "issues": issues,
                "total_steps": len(node_sequence)
            }
        )


class ExecutionEfficiencyEvaluator:
    """
    Evaluator for execution efficiency metrics.

    Tracks execution time, step count, and resource usage.
    """

    def __init__(
        self,
        max_execution_time: float = 30.0,
        max_steps: int = 20,
        pass_threshold: float = 0.7
    ):
        self.max_execution_time = max_execution_time
        self.max_steps = max_steps
        self.pass_threshold = pass_threshold

    def evaluate(
        self,
        execution_time: float,
        step_count: int,
        fields_extracted: int = 0
    ) -> EvaluationScore:
        """
        Evaluate execution efficiency.

        Args:
            execution_time: Total execution time in seconds
            step_count: Number of execution steps
            fields_extracted: Number of fields successfully extracted

        Returns:
            EvaluationScore with efficiency metrics
        """
        # Time score (linear decay)
        time_score = max(0, 1.0 - execution_time / self.max_execution_time)

        # Step efficiency score
        step_score = max(0, 1.0 - step_count / self.max_steps)

        # Fields per step efficiency
        fields_per_step = fields_extracted / step_count if step_count > 0 else 0

        # Weighted average
        score = (time_score * 0.4 + step_score * 0.4 + min(fields_per_step, 1.0) * 0.2)

        passed = score >= self.pass_threshold

        return EvaluationScore(
            evaluator_name="ExecutionEfficiencyEvaluator",
            score=score,
            passed=passed,
            details={
                "execution_time": execution_time,
                "step_count": step_count,
                "fields_extracted": fields_extracted,
                "fields_per_step": fields_per_step,
                "time_score": time_score,
                "step_score": step_score,
                "max_execution_time": self.max_execution_time,
                "max_steps": self.max_steps
            }
        )


def compare_fields(
    actual: Dict[str, Any],
    expected: Dict[str, Any],
    strict: bool = False
) -> Dict[str, Any]:
    """
    Compare actual fields against expected.

    Args:
        actual: Actually extracted fields
        expected: Expected field values
        strict: If True, require exact matches

    Returns:
        Dict with matched, mismatched, missing, extra lists and details
    """
    matched = []
    mismatched = []
    missing = []
    extra = []
    field_details = {}

    # Check all expected fields
    for key, expected_value in expected.items():
        if key not in actual:
            missing.append(key)
            field_details[key] = {
                "status": "missing",
                "expected": expected_value,
                "actual": None
            }
        else:
            actual_value = actual[key]
            if _values_match(actual_value, expected_value, strict):
                matched.append(key)
                field_details[key] = {
                    "status": "matched",
                    "expected": expected_value,
                    "actual": actual_value
                }
            else:
                mismatched.append(key)
                field_details[key] = {
                    "status": "mismatched",
                    "expected": expected_value,
                    "actual": actual_value
                }

    # Check for extra fields
    for key in actual:
        if key not in expected:
            extra.append(key)
            field_details[key] = {
                "status": "extra",
                "expected": None,
                "actual": actual[key]
            }

    return {
        "matched": matched,
        "mismatched": mismatched,
        "missing": missing,
        "extra": extra,
        "field_details": field_details
    }


def _values_match(actual: Any, expected: Any, strict: bool = False) -> bool:
    """Check if two values match."""
    if actual is None and expected is None:
        return True
    if actual is None or expected is None:
        return False

    # Handle dictionaries recursively
    if isinstance(expected, dict) and isinstance(actual, dict):
        for key, exp_val in expected.items():
            if key not in actual or not _values_match(actual[key], exp_val, strict):
                return False
        return True

    # Handle lists
    if isinstance(expected, list) and isinstance(actual, list):
        if len(expected) != len(actual):
            return False
        return all(_values_match(a, e, strict) for a, e in zip(actual, expected))

    # Handle string comparison
    if isinstance(expected, str) and isinstance(actual, str):
        if strict:
            return actual == expected
        return actual.strip().lower() == expected.strip().lower()

    # Handle numeric comparison
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        if strict:
            return actual == expected
        return abs(float(actual) - float(expected)) < 0.001

    # Default comparison
    return actual == expected


class LLMEvaluatorBase:
    """Base class for LLM-based evaluators."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: str = "gpt-4o-mini",
        api_base: str = "https://api.openai.com/v1"
    ):
        self.api_key = api_key or os.environ.get("OPENAI_API_KEY")
        self.model = model
        self.api_base = api_base

    async def _call_llm(self, prompt: str, system_prompt: str = "") -> str:
        """Call the LLM API."""
        if not self.api_key:
            raise ValueError("API key not configured for LLM evaluator")

        async with httpx.AsyncClient(timeout=60.0) as client:
            messages = []
            if system_prompt:
                messages.append({"role": "system", "content": system_prompt})
            messages.append({"role": "user", "content": prompt})

            response = await client.post(
                f"{self.api_base}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": self.model,
                    "messages": messages,
                    "temperature": 0,
                    "max_tokens": 1000
                }
            )
            response.raise_for_status()
            data = response.json()
            return data["choices"][0]["message"]["content"]


class HallucinationEvaluator(LLMEvaluatorBase):
    """
    Evaluator for detecting hallucinations in agent responses.

    Uses LLM-as-Judge to identify fabricated information that
    isn't supported by the input context.
    """

    def __init__(self, pass_threshold: float = 0.8, **kwargs):
        super().__init__(**kwargs)
        self.pass_threshold = pass_threshold

    async def evaluate(
        self,
        user_input: str,
        agent_response: str,
        context: Optional[str] = None
    ) -> EvaluationScore:
        """
        Evaluate response for hallucinations.

        Args:
            user_input: Original user message
            agent_response: Agent's response
            context: Optional additional context

        Returns:
            EvaluationScore with hallucination analysis
        """
        system_prompt = """You are an expert evaluator detecting hallucinations in AI responses.
A hallucination is when the AI makes up information that isn't in the input or context.

Evaluate the response and return a JSON object with:
- score: float from 0 to 1 (1 = no hallucinations, 0 = severe hallucinations)
- hallucinations: list of specific fabricated claims
- reasoning: brief explanation of your assessment"""

        prompt = f"""User Input: {user_input}

{f'Context: {context}' if context else ''}

Agent Response: {agent_response}

Analyze this response for hallucinations and return your evaluation as JSON."""

        try:
            llm_response = await self._call_llm(prompt, system_prompt)

            # Parse JSON from response
            try:
                # Try to extract JSON from the response
                json_start = llm_response.find("{")
                json_end = llm_response.rfind("}") + 1
                if json_start >= 0 and json_end > json_start:
                    evaluation = json.loads(llm_response[json_start:json_end])
                else:
                    evaluation = {"score": 0.5, "hallucinations": [], "reasoning": "Failed to parse response"}
            except json.JSONDecodeError:
                evaluation = {"score": 0.5, "hallucinations": [], "reasoning": "Failed to parse response"}

            score = float(evaluation.get("score", 0.5))
            passed = score >= self.pass_threshold

            return EvaluationScore(
                evaluator_name="HallucinationEvaluator",
                score=score,
                passed=passed,
                details={
                    "hallucinations": evaluation.get("hallucinations", []),
                    "reasoning": evaluation.get("reasoning", ""),
                    "user_input": user_input[:200],
                    "agent_response": agent_response[:500]
                }
            )

        except Exception as e:
            return EvaluationScore(
                evaluator_name="HallucinationEvaluator",
                score=0.0,
                passed=False,
                details={
                    "error": str(e),
                    "user_input": user_input[:200],
                    "agent_response": agent_response[:500]
                }
            )


class RelevanceEvaluator(LLMEvaluatorBase):
    """
    Evaluator for assessing response relevance.

    Uses LLM-as-Judge to determine if the response addresses
    the user's query appropriately.
    """

    def __init__(self, pass_threshold: float = 0.7, **kwargs):
        super().__init__(**kwargs)
        self.pass_threshold = pass_threshold

    async def evaluate(
        self,
        user_input: str,
        agent_response: str,
        expected_intent: Optional[str] = None
    ) -> EvaluationScore:
        """
        Evaluate response relevance.

        Args:
            user_input: Original user message
            agent_response: Agent's response
            expected_intent: Optional expected intent/topic

        Returns:
            EvaluationScore with relevance analysis
        """
        system_prompt = """You are an expert evaluator assessing response relevance.
Evaluate how well the response addresses the user's actual needs.

Return a JSON object with:
- score: float from 0 to 1 (1 = perfectly relevant, 0 = completely irrelevant)
- relevant_aspects: list of aspects that are relevant
- irrelevant_aspects: list of irrelevant or off-topic content
- reasoning: brief explanation"""

        prompt = f"""User Input: {user_input}

{f'Expected Intent: {expected_intent}' if expected_intent else ''}

Agent Response: {agent_response}

Evaluate the relevance of this response and return your evaluation as JSON."""

        try:
            llm_response = await self._call_llm(prompt, system_prompt)

            # Parse JSON from response
            try:
                json_start = llm_response.find("{")
                json_end = llm_response.rfind("}") + 1
                if json_start >= 0 and json_end > json_start:
                    evaluation = json.loads(llm_response[json_start:json_end])
                else:
                    evaluation = {"score": 0.5, "relevant_aspects": [], "irrelevant_aspects": [], "reasoning": "Failed to parse"}
            except json.JSONDecodeError:
                evaluation = {"score": 0.5, "relevant_aspects": [], "irrelevant_aspects": [], "reasoning": "Failed to parse"}

            score = float(evaluation.get("score", 0.5))
            passed = score >= self.pass_threshold

            return EvaluationScore(
                evaluator_name="RelevanceEvaluator",
                score=score,
                passed=passed,
                details={
                    "relevant_aspects": evaluation.get("relevant_aspects", []),
                    "irrelevant_aspects": evaluation.get("irrelevant_aspects", []),
                    "reasoning": evaluation.get("reasoning", ""),
                    "expected_intent": expected_intent
                }
            )

        except Exception as e:
            return EvaluationScore(
                evaluator_name="RelevanceEvaluator",
                score=0.0,
                passed=False,
                details={"error": str(e)}
            )


class ResponseQualityEvaluator(LLMEvaluatorBase):
    """
    Comprehensive evaluator for response quality.

    Assesses multiple dimensions: helpfulness, clarity,
    completeness, and professionalism.
    """

    def __init__(self, pass_threshold: float = 0.7, **kwargs):
        super().__init__(**kwargs)
        self.pass_threshold = pass_threshold

    async def evaluate(
        self,
        user_input: str,
        agent_response: str,
        criteria: Optional[List[str]] = None
    ) -> EvaluationScore:
        """
        Evaluate overall response quality.

        Args:
            user_input: Original user message
            agent_response: Agent's response
            criteria: Optional custom evaluation criteria

        Returns:
            EvaluationScore with quality breakdown
        """
        default_criteria = criteria or [
            "helpfulness",
            "clarity",
            "completeness",
            "professionalism",
            "accuracy"
        ]

        system_prompt = f"""You are an expert evaluator assessing AI response quality.
Evaluate the response on these criteria: {', '.join(default_criteria)}

Return a JSON object with:
- overall_score: float from 0 to 1
- criteria_scores: object mapping each criterion to a score (0-1)
- strengths: list of response strengths
- improvements: list of suggested improvements
- reasoning: brief overall assessment"""

        prompt = f"""User Input: {user_input}

Agent Response: {agent_response}

Evaluate this response on the specified criteria and return your evaluation as JSON."""

        try:
            llm_response = await self._call_llm(prompt, system_prompt)

            # Parse JSON from response
            try:
                json_start = llm_response.find("{")
                json_end = llm_response.rfind("}") + 1
                if json_start >= 0 and json_end > json_start:
                    evaluation = json.loads(llm_response[json_start:json_end])
                else:
                    evaluation = {"overall_score": 0.5, "criteria_scores": {}, "strengths": [], "improvements": []}
            except json.JSONDecodeError:
                evaluation = {"overall_score": 0.5, "criteria_scores": {}, "strengths": [], "improvements": []}

            score = float(evaluation.get("overall_score", 0.5))
            passed = score >= self.pass_threshold

            return EvaluationScore(
                evaluator_name="ResponseQualityEvaluator",
                score=score,
                passed=passed,
                details={
                    "criteria_scores": evaluation.get("criteria_scores", {}),
                    "strengths": evaluation.get("strengths", []),
                    "improvements": evaluation.get("improvements", []),
                    "reasoning": evaluation.get("reasoning", ""),
                    "evaluated_criteria": default_criteria
                }
            )

        except Exception as e:
            return EvaluationScore(
                evaluator_name="ResponseQualityEvaluator",
                score=0.0,
                passed=False,
                details={"error": str(e)}
            )


class CompositeEvaluator:
    """
    Combines multiple evaluators into a single evaluation.

    Runs all configured evaluators and aggregates results.
    """

    def __init__(
        self,
        evaluators: List[tuple],  # List of (name, evaluator, weight) tuples
        pass_threshold: float = 0.7
    ):
        self.evaluators = evaluators
        self.pass_threshold = pass_threshold

    async def evaluate(self, **kwargs) -> EvaluationScore:
        """
        Run all evaluators and aggregate results.

        Args:
            **kwargs: Arguments passed to each evaluator

        Returns:
            Aggregated EvaluationScore
        """
        results = []
        weighted_sum = 0.0
        total_weight = 0.0

        for name, evaluator, weight in self.evaluators:
            try:
                if hasattr(evaluator.evaluate, '__call__'):
                    # Check if it's async
                    import asyncio
                    if asyncio.iscoroutinefunction(evaluator.evaluate):
                        result = await evaluator.evaluate(**kwargs)
                    else:
                        result = evaluator.evaluate(**kwargs)

                    results.append({
                        "name": name,
                        "score": result.score,
                        "passed": result.passed,
                        "weight": weight,
                        "details": result.details
                    })

                    weighted_sum += result.score * weight
                    total_weight += weight

            except Exception as e:
                results.append({
                    "name": name,
                    "score": 0.0,
                    "passed": False,
                    "weight": weight,
                    "error": str(e)
                })

        # Calculate weighted average
        final_score = weighted_sum / total_weight if total_weight > 0 else 0.0
        passed = final_score >= self.pass_threshold

        return EvaluationScore(
            evaluator_name="CompositeEvaluator",
            score=final_score,
            passed=passed,
            details={
                "evaluator_results": results,
                "total_evaluators": len(self.evaluators),
                "passed_evaluators": sum(1 for r in results if r.get("passed", False))
            }
        )
