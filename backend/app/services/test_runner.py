"""Test runner service for executing test cases against the permit agent."""

import httpx
import uuid
from datetime import datetime
from typing import Dict, Any, Optional, Tuple, List
from pydantic import BaseModel

from app.config import settings
from app.models.trace import TraceCreate, ExecutionStep, IntentState, ConversationTurn
from app.models.test_case import TestCase
from app.models.test_run import TestRunCreate
from app.db.repositories.trace_repository import TraceRepository
from app.db.repositories.test_case_repository import TestCaseRepository
from app.db.repositories.test_run_repository import TestRunRepository
from app.db.repositories.prompt_repository import PromptRepository


class TestRunResult(BaseModel):
    """Result of a test run."""

    test_case_id: str
    trace_id: str
    passed: bool
    execution_time: float
    field_match_score: float
    matched_fields: list[str]
    mismatched_fields: list[str]
    missing_fields: list[str]
    extra_fields: list[str]
    error: Optional[str] = None


class TestRunnerService:
    """Service for running test cases against the permit agent."""

    def __init__(
        self,
        trace_repo: TraceRepository,
        test_case_repo: TestCaseRepository,
        test_run_repo: TestRunRepository,
        prompt_repo: Optional[PromptRepository] = None,
        permit_agent_url: Optional[str] = None
    ):
        self.trace_repo = trace_repo
        self.test_case_repo = test_case_repo
        self.test_run_repo = test_run_repo
        self.prompt_repo = prompt_repo
        self.permit_agent_url = permit_agent_url or settings.permit_agent_url

    async def _get_prompt_overrides(self, prompt_version: Optional[str] = None, project_id: Optional[str] = None) -> Dict[str, str]:
        """
        Fetch all active prompts and return them as overrides for the agent.

        If prompt_version is specified, fetch that specific version.
        Otherwise, fetch all active prompts for the project.
        """
        if not self.prompt_repo:
            return {}

        prompt_overrides = {}

        try:
            # Fetch all prompts for the project
            prompts = await self.prompt_repo.list_all(project_id=project_id)

            # Group by name and get active ones
            for prompt in prompts:
                if prompt.active:
                    prompt_overrides[prompt.name] = prompt.content

            return prompt_overrides
        except Exception as e:
            print(f"Warning: Failed to fetch prompts: {e}")
            return {}

    async def _save_test_run(
        self,
        test_case: TestCase,
        trace_id: str,
        passed: bool,
        execution_time: float,
        comparison: Dict[str, Any],
        actual_output: Dict[str, Any],
        prompt_version: Optional[str] = None,
        error: Optional[str] = None
    ) -> str:
        """Save a test run record to the database."""
        test_run = TestRunCreate(
            test_case_id=test_case.id,
            test_case_name=test_case.name,
            trace_id=trace_id,
            prompt_version=prompt_version,
            passed=passed,
            execution_time=execution_time,
            field_match_score=comparison.get("score", 0.0),
            matched_fields=comparison.get("matched", []),
            mismatched_fields=comparison.get("mismatched", []),
            missing_fields=comparison.get("missing", []),
            extra_fields=comparison.get("extra", []),
            actual_output=actual_output,
            expected_output=test_case.expected_output,
            error=error,
            tags=test_case.tags,
            test_type=getattr(test_case, 'test_type', 'single_turn')
        )
        return await self.test_run_repo.create(test_run)

    async def run_test_case(
        self,
        test_case: TestCase,
        prompt_version: Optional[str] = None,
        timeout: float = 60.0
    ) -> TestRunResult:
        """
        Run a single test case against the permit agent.

        Args:
            test_case: The test case to run
            prompt_version: Optional prompt version to use
            timeout: Request timeout in seconds

        Returns:
            TestRunResult with pass/fail status and details
        """
        # Route to appropriate handler based on test type
        test_type = getattr(test_case, 'test_type', 'single_turn')

        if test_type == "multi_turn":
            return await self._run_multi_turn_test(
                test_case=test_case,
                prompt_version=prompt_version,
                timeout=timeout
            )
        elif test_type == "persona":
            return await self._run_persona_test(
                test_case=test_case,
                prompt_version=prompt_version,
                timeout=timeout
            )
        else:
            return await self._run_single_turn_test(
                test_case=test_case,
                prompt_version=prompt_version,
                timeout=timeout
            )

    async def _run_single_turn_test(
        self,
        test_case: TestCase,
        prompt_version: Optional[str] = None,
        timeout: float = 60.0
    ) -> TestRunResult:
        """Run a single-turn extraction test."""
        session_id = f"test_{uuid.uuid4().hex[:12]}"
        start_time = datetime.utcnow()

        try:
            # Fetch prompt overrides from the database (test mode)
            prompt_overrides = await self._get_prompt_overrides(
                prompt_version=prompt_version,
                project_id=getattr(test_case, 'project_id', None)
            )

            # Call the permit agent API with prompt overrides
            agent_response = await self._call_permit_agent(
                session_id=session_id,
                message=test_case.input_message,
                prompt_version=prompt_version,
                prompt_overrides=prompt_overrides if prompt_overrides else None,
                timeout=timeout
            )

            execution_time = (datetime.utcnow() - start_time).total_seconds()

            # Extract the trace data from the response
            trace_data = self._extract_trace_data(
                agent_response=agent_response,
                session_id=session_id,
                user_message=test_case.input_message,
                execution_time=execution_time,
                prompt_version=prompt_version,
                test_case_id=test_case.id
            )

            # Save the trace
            trace_id = await self.trace_repo.create(trace_data)

            # Compare results with expected output
            comparison = self._compare_results(
                actual=agent_response.get("collected_fields", {}),
                expected=test_case.expected_output
            )

            # Determine pass/fail
            passed = comparison["score"] >= 0.8 and len(comparison["mismatched"]) == 0

            # Update test case statistics
            await self.test_case_repo.update_stats(
                test_case_id=test_case.id,
                passed=passed,
                trace_id=trace_id
            )

            # Save test run record
            await self._save_test_run(
                test_case=test_case,
                trace_id=trace_id,
                passed=passed,
                execution_time=execution_time,
                comparison=comparison,
                actual_output=agent_response.get("collected_fields", {}),
                prompt_version=prompt_version
            )

            return TestRunResult(
                test_case_id=test_case.id,
                trace_id=trace_id,
                passed=passed,
                execution_time=execution_time,
                field_match_score=comparison["score"],
                matched_fields=comparison["matched"],
                mismatched_fields=comparison["mismatched"],
                missing_fields=comparison["missing"],
                extra_fields=comparison["extra"]
            )

        except httpx.TimeoutException:
            # Save failed run
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=timeout,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=f"Request timed out after {timeout}s"
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=timeout,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=f"Request timed out after {timeout}s"
            )
        except httpx.HTTPStatusError as e:
            # Save failed run
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=0.0,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=f"HTTP error: {e.response.status_code}"
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=0.0,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=f"HTTP error: {e.response.status_code}"
            )
        except Exception as e:
            # Save failed run
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=0.0,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=str(e)
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=0.0,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=str(e)
            )

    async def _run_multi_turn_test(
        self,
        test_case: TestCase,
        prompt_version: Optional[str] = None,
        timeout: float = 60.0
    ) -> TestRunResult:
        """
        Run a multi-turn context retention test.

        Sends all messages in sequence using the same session_id,
        then evaluates the final collected_fields against expected_output.
        """
        session_id = f"test_{uuid.uuid4().hex[:12]}"
        start_time = datetime.utcnow()
        all_traces = []
        final_response = None

        try:
            messages = test_case.messages or []

            # Send each message in sequence, same session
            for i, message in enumerate(messages):
                agent_response = await self._call_permit_agent(
                    session_id=session_id,
                    message=message,
                    prompt_version=prompt_version,
                    timeout=timeout
                )
                all_traces.append({
                    "turn": i + 1,
                    "user_message": message,
                    "agent_response": agent_response.get("assistant_message", ""),
                    "collected_fields": agent_response.get("collected_fields", {}),
                    "execution_trace": agent_response.get("execution_trace", [])
                })
                final_response = agent_response

            execution_time = (datetime.utcnow() - start_time).total_seconds()

            if not final_response:
                return TestRunResult(
                    test_case_id=test_case.id,
                    trace_id="",
                    passed=False,
                    execution_time=execution_time,
                    field_match_score=0.0,
                    matched_fields=[],
                    mismatched_fields=[],
                    missing_fields=list(test_case.expected_output.keys()),
                    extra_fields=[],
                    error="No messages to send"
                )

            # Save a combined trace for the multi-turn conversation
            trace_data = self._extract_multi_turn_trace_data(
                all_traces=all_traces,
                session_id=session_id,
                execution_time=execution_time,
                prompt_version=prompt_version,
                test_case_id=test_case.id
            )
            trace_id = await self.trace_repo.create(trace_data)

            # Compare final results with expected output
            final_fields = final_response.get("collected_fields", {})
            comparison = self._compare_results(
                actual=final_fields,
                expected=test_case.expected_output
            )

            # Determine pass/fail
            passed = comparison["score"] >= 0.8 and len(comparison["mismatched"]) == 0

            # Update test case statistics
            await self.test_case_repo.update_stats(
                test_case_id=test_case.id,
                passed=passed,
                trace_id=trace_id
            )

            # Save test run record
            await self._save_test_run(
                test_case=test_case,
                trace_id=trace_id,
                passed=passed,
                execution_time=execution_time,
                comparison=comparison,
                actual_output=final_fields,
                prompt_version=prompt_version
            )

            return TestRunResult(
                test_case_id=test_case.id,
                trace_id=trace_id,
                passed=passed,
                execution_time=execution_time,
                field_match_score=comparison["score"],
                matched_fields=comparison["matched"],
                mismatched_fields=comparison["mismatched"],
                missing_fields=comparison["missing"],
                extra_fields=comparison["extra"]
            )

        except httpx.TimeoutException:
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=timeout,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=f"Request timed out after {timeout}s"
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=timeout,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=f"Request timed out after {timeout}s"
            )
        except httpx.HTTPStatusError as e:
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=0.0,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=f"HTTP error: {e.response.status_code}"
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=0.0,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=f"HTTP error: {e.response.status_code}"
            )
        except Exception as e:
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=0.0,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=str(e)
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=0.0,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=str(e)
            )

    async def _run_persona_test(
        self,
        test_case: TestCase,
        prompt_version: Optional[str] = None,
        timeout: float = 60.0
    ) -> TestRunResult:
        """
        Run a persona-based test with LLM-simulated customer.

        Uses Gemini to simulate a customer with a specific persona,
        having a conversation with the agent until max_turns or completion.
        """
        from app.services.gemini_service import get_gemini_service
        from app.services.personas import format_persona_prompt

        session_id = f"persona_{uuid.uuid4().hex[:12]}"
        start_time = datetime.utcnow()
        conversation_history = []
        all_traces = []

        try:
            gemini = get_gemini_service()
            if not gemini.is_configured():
                return TestRunResult(
                    test_case_id=test_case.id,
                    trace_id="",
                    passed=False,
                    execution_time=0.0,
                    field_match_score=0.0,
                    matched_fields=[],
                    mismatched_fields=[],
                    missing_fields=list(test_case.expected_output.keys()),
                    extra_fields=[],
                    error="Gemini API key not configured. Set GEMINI_API_KEY in .env"
                )

            # Get persona and format system prompt
            persona_id = test_case.persona_id or "easy"
            scenario = test_case.scenario
            user_goal = scenario.user_goal if scenario else "Get a permit"
            available_info = scenario.available_info if scenario else {}
            custom_prompt = scenario.custom_prompt if scenario else None

            # Use custom prompt if provided, otherwise use persona template
            if custom_prompt:
                # Format available info into custom prompt
                info_text = "\n".join([f"- {k}: {v}" for k, v in available_info.items()])
                system_prompt = custom_prompt.format(
                    user_goal=user_goal,
                    available_info=info_text
                )
            else:
                system_prompt = format_persona_prompt(persona_id, user_goal, available_info)
            max_turns = test_case.max_turns or 10

            # Generate initial user message
            user_message = await gemini.generate_initial_message(system_prompt, user_goal)
            final_response = None

            for turn in range(max_turns):
                # Send user message to agent
                agent_response = await self._call_permit_agent(
                    session_id=session_id,
                    message=user_message,
                    prompt_version=prompt_version,
                    timeout=timeout
                )

                # Store trace data
                all_traces.append({
                    "turn": turn + 1,
                    "user_message": user_message,
                    "agent_response": agent_response.get("assistant_message", ""),
                    "collected_fields": agent_response.get("collected_fields", {}),
                    "execution_trace": agent_response.get("execution_trace", [])
                })

                # Add to conversation history
                conversation_history.append({"role": "user", "content": user_message})
                conversation_history.append({"role": "assistant", "content": agent_response.get("assistant_message", "")})

                final_response = agent_response

                # Check if agent has collected all expected fields
                collected = agent_response.get("collected_fields", {})
                comparison = self._compare_results(collected, test_case.expected_output)
                if comparison["score"] >= 1.0 and len(comparison["missing"]) == 0:
                    # All fields collected, stop conversation
                    break

                # Check if this is the last turn
                if turn >= max_turns - 1:
                    break

                # Generate simulated user response for next turn
                agent_msg = agent_response.get("assistant_message", "How can I help you?")
                user_message = await gemini.simulate_user_response(
                    system_prompt=system_prompt,
                    conversation_history=conversation_history,
                    agent_message=agent_msg
                )

            execution_time = (datetime.utcnow() - start_time).total_seconds()

            if not final_response:
                return TestRunResult(
                    test_case_id=test_case.id,
                    trace_id="",
                    passed=False,
                    execution_time=execution_time,
                    field_match_score=0.0,
                    matched_fields=[],
                    mismatched_fields=[],
                    missing_fields=list(test_case.expected_output.keys()),
                    extra_fields=[],
                    error="No conversation occurred"
                )

            # Save trace
            trace_data = self._extract_persona_trace_data(
                all_traces=all_traces,
                session_id=session_id,
                execution_time=execution_time,
                prompt_version=prompt_version,
                test_case_id=test_case.id,
                persona_id=persona_id
            )
            trace_id = await self.trace_repo.create(trace_data)

            # Final comparison
            final_fields = final_response.get("collected_fields", {})
            comparison = self._compare_results(final_fields, test_case.expected_output)
            passed = comparison["score"] >= 0.8 and len(comparison["mismatched"]) == 0

            # Update stats
            await self.test_case_repo.update_stats(
                test_case_id=test_case.id,
                passed=passed,
                trace_id=trace_id
            )

            # Save test run record
            await self._save_test_run(
                test_case=test_case,
                trace_id=trace_id,
                passed=passed,
                execution_time=execution_time,
                comparison=comparison,
                actual_output=final_fields,
                prompt_version=prompt_version
            )

            return TestRunResult(
                test_case_id=test_case.id,
                trace_id=trace_id,
                passed=passed,
                execution_time=execution_time,
                field_match_score=comparison["score"],
                matched_fields=comparison["matched"],
                mismatched_fields=comparison["mismatched"],
                missing_fields=comparison["missing"],
                extra_fields=comparison["extra"]
            )

        except Exception as e:
            await self._save_test_run(
                test_case=test_case,
                trace_id="",
                passed=False,
                execution_time=0.0,
                comparison={"score": 0.0, "matched": [], "mismatched": [], "missing": list(test_case.expected_output.keys()), "extra": []},
                actual_output={},
                prompt_version=prompt_version,
                error=str(e)
            )
            return TestRunResult(
                test_case_id=test_case.id,
                trace_id="",
                passed=False,
                execution_time=0.0,
                field_match_score=0.0,
                matched_fields=[],
                mismatched_fields=[],
                missing_fields=list(test_case.expected_output.keys()),
                extra_fields=[],
                error=str(e)
            )

    def _extract_persona_trace_data(
        self,
        all_traces: list,
        session_id: str,
        execution_time: float,
        prompt_version: Optional[str],
        test_case_id: str,
        persona_id: str
    ) -> TraceCreate:
        """Extract trace data from persona-based conversation."""
        execution_steps = []

        for trace in all_traces:
            turn = trace["turn"]
            for step in trace.get("execution_trace", []):
                execution_steps.append(ExecutionStep(
                    node=f"Persona-{persona_id}-Turn{turn}:{step.get('node', 'Unknown')}",
                    timestamp=datetime.fromisoformat(step["timestamp"]) if step.get("timestamp") else datetime.utcnow(),
                    current_field=step.get("current_field"),
                    newly_extracted=step.get("newly_extracted", []),
                    missing_count=step.get("missing_count", 0),
                    next_node=step.get("next_node"),
                    message=step.get("message")
                ))

        final_trace = all_traces[-1] if all_traces else {}
        final_fields = final_trace.get("collected_fields", {})

        # Build conversation history
        conversation_history = [
            ConversationTurn(
                turn=t["turn"],
                user_message=t["user_message"],
                assistant_message=t["agent_response"],
                collected_fields=t.get("collected_fields", {})
            )
            for t in all_traces
        ]

        # Summary for user_message field
        first_message = all_traces[0]["user_message"] if all_traces else ""

        intent_state = IntentState(
            collected_fields=final_fields,
            missing_fields=[],
            permit_queue=[],
            project_id=None
        )

        return TraceCreate(
            session_id=session_id,
            execution_trace=execution_steps,
            user_message=first_message,
            assistant_message=final_trace.get("agent_response", ""),
            intent_state=intent_state,
            execution_time=execution_time,
            prompt_version=prompt_version,
            test_case_id=test_case_id,
            conversation_history=conversation_history,
            test_type="persona"
        )

    def _extract_multi_turn_trace_data(
        self,
        all_traces: list,
        session_id: str,
        execution_time: float,
        prompt_version: Optional[str],
        test_case_id: str
    ) -> TraceCreate:
        """Extract combined trace data from multi-turn conversation."""
        execution_steps = []

        # Combine execution traces from all turns
        for trace in all_traces:
            turn = trace["turn"]
            for step in trace.get("execution_trace", []):
                execution_steps.append(ExecutionStep(
                    node=f"Turn{turn}:{step.get('node', 'Unknown')}",
                    timestamp=datetime.fromisoformat(step["timestamp"]) if step.get("timestamp") else datetime.utcnow(),
                    current_field=step.get("current_field"),
                    newly_extracted=step.get("newly_extracted", []),
                    missing_count=step.get("missing_count", 0),
                    next_node=step.get("next_node"),
                    message=step.get("message")
                ))

        # Get final state from last turn
        final_trace = all_traces[-1] if all_traces else {}
        final_fields = final_trace.get("collected_fields", {})

        # Build conversation history
        conversation_history = [
            ConversationTurn(
                turn=t["turn"],
                user_message=t["user_message"],
                assistant_message=t["agent_response"],
                collected_fields=t.get("collected_fields", {})
            )
            for t in all_traces
        ]

        # First message for summary
        first_message = all_traces[0]["user_message"] if all_traces else ""

        # Get final assistant message
        final_assistant_message = final_trace.get("agent_response", "")

        intent_state = IntentState(
            collected_fields=final_fields,
            missing_fields=[],
            permit_queue=[],
            project_id=None
        )

        return TraceCreate(
            session_id=session_id,
            execution_trace=execution_steps,
            user_message=first_message,
            assistant_message=final_assistant_message,
            intent_state=intent_state,
            execution_time=execution_time,
            prompt_version=prompt_version,
            test_case_id=test_case_id,
            conversation_history=conversation_history,
            test_type="multi_turn"
        )

    async def _call_permit_agent(
        self,
        session_id: str,
        message: str,
        prompt_version: Optional[str] = None,
        prompt_overrides: Optional[Dict[str, str]] = None,
        timeout: float = 60.0
    ) -> Dict[str, Any]:
        """
        Call the permit agent API and return the response.

        Args:
            session_id: Unique session identifier
            message: User message to send
            prompt_version: Optional prompt version identifier (legacy support)
            prompt_overrides: Dict of prompt_name -> prompt_content to override
            timeout: Request timeout in seconds
        """
        async with httpx.AsyncClient(timeout=timeout) as client:
            payload = {
                "session_id": session_id,
                "message": message
            }

            # Send prompt overrides if provided (test mode)
            if prompt_overrides:
                payload["prompt_overrides"] = prompt_overrides

            # Also send version for backward compatibility
            if prompt_version:
                payload["prompt_version"] = prompt_version

            response = await client.post(
                f"{self.permit_agent_url}/api/test-run",
                json=payload
            )
            response.raise_for_status()
            return response.json()

    def _extract_trace_data(
        self,
        agent_response: Dict[str, Any],
        session_id: str,
        user_message: str,
        execution_time: float,
        prompt_version: Optional[str],
        test_case_id: str
    ) -> TraceCreate:
        """Extract trace data from the agent response."""
        # Parse execution trace from agent response
        raw_trace = agent_response.get("execution_trace", [])
        execution_steps = []

        for step in raw_trace:
            execution_steps.append(ExecutionStep(
                node=step.get("node", "Unknown"),
                timestamp=datetime.fromisoformat(step["timestamp"]) if step.get("timestamp") else datetime.utcnow(),
                current_field=step.get("current_field"),
                newly_extracted=step.get("newly_extracted", []),
                missing_count=step.get("missing_count", 0),
                next_node=step.get("next_node"),
                message=step.get("message")
            ))

        # Parse intent state
        raw_state = agent_response.get("intent_state", {})
        intent_state = IntentState(
            collected_fields=raw_state.get("collected_fields", agent_response.get("collected_fields", {})),
            missing_fields=raw_state.get("missing_fields", []),
            permit_queue=raw_state.get("permit_queue", []),
            project_id=raw_state.get("project_id")
        )

        return TraceCreate(
            session_id=session_id,
            execution_trace=execution_steps,
            user_message=user_message,
            assistant_message=agent_response.get("assistant_message", ""),
            intent_state=intent_state,
            execution_time=execution_time,
            prompt_version=prompt_version,
            test_case_id=test_case_id
        )

    def _compare_results(
        self,
        actual: Dict[str, Any],
        expected: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Compare actual results with expected output.

        Returns a dict with:
        - score: float between 0 and 1
        - matched: list of field names that match
        - mismatched: list of field names with wrong values
        - missing: list of expected fields not in actual
        - extra: list of actual fields not in expected
        """
        matched = []
        mismatched = []
        missing = []
        extra = []

        # Check all expected fields
        for key, expected_value in expected.items():
            if key not in actual:
                missing.append(key)
            elif self._values_match(actual[key], expected_value):
                matched.append(key)
            else:
                mismatched.append(key)

        # Check for extra fields
        for key in actual:
            if key not in expected:
                extra.append(key)

        # Calculate score
        total_expected = len(expected)
        if total_expected == 0:
            score = 1.0 if len(actual) == 0 else 0.5
        else:
            score = len(matched) / total_expected

        return {
            "score": score,
            "matched": matched,
            "mismatched": mismatched,
            "missing": missing,
            "extra": extra
        }

    def _values_match(self, actual: Any, expected: Any) -> bool:
        """Check if two values match (with some flexibility)."""
        # Handle None
        if actual is None and expected is None:
            return True
        if actual is None or expected is None:
            return False

        # Handle dictionaries recursively
        if isinstance(expected, dict) and isinstance(actual, dict):
            for key, exp_val in expected.items():
                if key not in actual or not self._values_match(actual[key], exp_val):
                    return False
            return True

        # Handle lists
        if isinstance(expected, list) and isinstance(actual, list):
            if len(expected) != len(actual):
                return False
            return all(self._values_match(a, e) for a, e in zip(actual, expected))

        # Handle string comparison (case-insensitive, trimmed)
        if isinstance(expected, str) and isinstance(actual, str):
            return actual.strip().lower() == expected.strip().lower()

        # Handle numeric comparison
        if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
            return abs(float(actual) - float(expected)) < 0.001

        # Default comparison
        return actual == expected

    async def run_batch(
        self,
        test_case_ids: list[str],
        prompt_version: Optional[str] = None,
        timeout: float = 60.0
    ) -> list[TestRunResult]:
        """Run multiple test cases and return results."""
        results = []

        for test_case_id in test_case_ids:
            test_case = await self.test_case_repo.get_by_id(test_case_id)
            if test_case:
                result = await self.run_test_case(
                    test_case=test_case,
                    prompt_version=prompt_version,
                    timeout=timeout
                )
                results.append(result)

        return results
