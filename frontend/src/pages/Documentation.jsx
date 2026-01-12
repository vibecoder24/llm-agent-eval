/**
 * Integration Documentation Page
 * Explains how to integrate the evaluation tool with your agent
 */
import { useState } from 'react';
import Card from '../components/common/Card';

export default function Documentation() {
  const [copiedCode, setCopiedCode] = useState(null);

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const CodeBlock = ({ code, language = 'python', id }) => (
    <div className="relative group">
      <pre className="bg-primary rounded-lg p-4 overflow-x-auto text-sm border border-divide-subtle">
        <code className="text-content-secondary">{code}</code>
      </pre>
      <button
        onClick={() => copyToClipboard(code, id)}
        className="absolute top-2 right-2 p-2 rounded-lg bg-tertiary hover:bg-tertiary/80 text-content-secondary opacity-0 group-hover:opacity-100 transition-opacity"
        title="Copy code"
      >
        {copiedCode === id ? (
          <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        )}
      </button>
    </div>
  );

  const tracePayloadExample = `{
  "session_id": "session_abc123",
  "user_message": "I need an HVAC permit for 123 Main St",
  "assistant_message": "I can help you with that HVAC permit...",
  "execution_time": 2.45,
  "prompt_version": "v1.0",
  "test_case_id": null,
  "execution_trace": [
    {
      "node": "Supervisor",
      "timestamp": "2025-01-07T10:00:00Z",
      "current_field": null,
      "newly_extracted": [],
      "missing_count": 5,
      "next_node": "MultiFieldExtractor",
      "message": "Routing to extraction agent"
    },
    {
      "node": "MultiFieldExtractor",
      "timestamp": "2025-01-07T10:00:01Z",
      "current_field": "permit_type",
      "newly_extracted": ["permit_type", "address"],
      "missing_count": 3,
      "next_node": "Supervisor",
      "message": "Extracted permit_type and address"
    }
  ],
  "intent_state": {
    "collected_fields": {
      "permit_type": "HVAC",
      "address": "123 Main St"
    },
    "missing_fields": ["scope_of_work", "contractor_name", "start_date"],
    "permit_queue": [],
    "project_id": null
  }
}`;

  const agentIntegrationCode = `# Add this to your permit agent (e.g., in your LangGraph workflow)
import httpx
from datetime import datetime
from typing import List, Dict, Any, Optional

class EvalTracer:
    """Helper class to capture and send traces to the evaluation tool."""

    def __init__(self, eval_tool_url: str = "http://localhost:8000/api/eval"):
        self.eval_tool_url = eval_tool_url
        self.execution_trace: List[Dict] = []
        self.start_time: float = None

    def start(self):
        """Call at the start of agent execution."""
        import time
        self.start_time = time.time()
        self.execution_trace = []

    def log_step(
        self,
        node: str,
        current_field: Optional[str] = None,
        newly_extracted: List[str] = None,
        missing_count: int = 0,
        next_node: Optional[str] = None,
        message: Optional[str] = None
    ):
        """Log a single execution step."""
        self.execution_trace.append({
            "node": node,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "current_field": current_field,
            "newly_extracted": newly_extracted or [],
            "missing_count": missing_count,
            "next_node": next_node,
            "message": message[:200] if message else None  # Truncate long messages
        })

    async def send_trace(
        self,
        session_id: str,
        user_message: str,
        assistant_message: str,
        intent_state: Dict[str, Any],
        prompt_version: Optional[str] = None,
        test_case_id: Optional[str] = None
    ):
        """Send the collected trace to the evaluation tool."""
        import time

        payload = {
            "session_id": session_id,
            "user_message": user_message,
            "assistant_message": assistant_message,
            "execution_time": time.time() - self.start_time,
            "prompt_version": prompt_version,
            "test_case_id": test_case_id,
            "execution_trace": self.execution_trace,
            "intent_state": {
                "collected_fields": intent_state.get("collected_fields", {}),
                "missing_fields": intent_state.get("missing_fields", []),
                "permit_queue": intent_state.get("permit_queue", []),
                "project_id": intent_state.get("project_id")
            }
        }

        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(
                    f"{self.eval_tool_url}/traces",
                    json=payload,
                    timeout=10.0
                )
                response.raise_for_status()
                return response.json()
            except Exception as e:
                print(f"Failed to send trace: {e}")
                return None`;

  const langgraphIntegrationCode = `# Example: Integrating with a LangGraph workflow
from langgraph.graph import StateGraph
from your_agent import AgentState

# Initialize the tracer
tracer = EvalTracer(eval_tool_url="http://localhost:8000/api/eval")

def supervisor_node(state: AgentState):
    tracer.log_step(
        node="Supervisor",
        missing_count=len(state.missing_fields),
        next_node=state.next_node,
        message=f"Routing to {state.next_node}"
    )
    # ... your supervisor logic
    return state

def extraction_node(state: AgentState):
    # ... your extraction logic
    newly_extracted = get_newly_extracted_fields(state)

    tracer.log_step(
        node="MultiFieldExtractor",
        current_field=state.current_field,
        newly_extracted=newly_extracted,
        missing_count=len(state.missing_fields),
        next_node="Supervisor",
        message=f"Extracted {len(newly_extracted)} fields"
    )
    return state

# In your main execution flow:
async def run_agent(user_message: str, session_id: str):
    tracer.start()

    # Run your agent workflow
    result = await graph.ainvoke({"user_message": user_message})

    # Send trace to evaluation tool
    await tracer.send_trace(
        session_id=session_id,
        user_message=user_message,
        assistant_message=result["assistant_message"],
        intent_state=result["intent_state"],
        prompt_version="v1.0"
    )

    return result`;

  const testRunEndpointCode = `# Optional: Add a test-run endpoint to your permit agent
# This allows the evaluation tool to run test cases against your agent

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional

app = FastAPI()

class TestRunRequest(BaseModel):
    test_case_id: str
    user_message: str
    conversation_history: List[Dict[str, str]] = []
    prompt_version: Optional[str] = None

class TestRunResponse(BaseModel):
    session_id: str
    assistant_message: str
    intent_state: Dict[str, Any]
    execution_time: float
    trace_id: str

@app.post("/api/test-run", response_model=TestRunResponse)
async def run_test(request: TestRunRequest):
    """
    Run the agent with a test case and return detailed results.
    The trace is automatically sent to the evaluation tool.
    """
    import uuid

    session_id = f"test_{uuid.uuid4().hex[:8]}"
    tracer = EvalTracer()
    tracer.start()

    try:
        # Run your agent
        result = await run_agent_with_history(
            user_message=request.user_message,
            history=request.conversation_history
        )

        # Send trace
        trace_response = await tracer.send_trace(
            session_id=session_id,
            user_message=request.user_message,
            assistant_message=result["assistant_message"],
            intent_state=result["intent_state"],
            prompt_version=request.prompt_version,
            test_case_id=request.test_case_id
        )

        return TestRunResponse(
            session_id=session_id,
            assistant_message=result["assistant_message"],
            intent_state=result["intent_state"],
            execution_time=tracer.execution_time,
            trace_id=trace_response.get("id") if trace_response else None
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))`;

  const curlTestCommand = `# Test the trace endpoint
curl -X POST http://localhost:8000/api/eval/traces \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(JSON.parse(tracePayloadExample), null, 2).split('\n').join('\\\n')}'`;

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-content-primary mb-2">Integration Guide</h1>
        <p className="text-content-secondary">
          Learn how to integrate the evaluation tool with your permit agent to capture traces and run evaluations.
        </p>
      </div>

      {/* Quick Start */}
      <Card title="Quick Start">
        <div className="space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center flex-shrink-0 font-semibold">
              1
            </div>
            <div>
              <h3 className="text-content-primary font-medium">Start the Evaluation Tool</h3>
              <p className="text-content-secondary text-sm mt-1">
                Run both the backend (FastAPI) and frontend (React) servers.
              </p>
              <CodeBlock
                id="start-servers"
                code={`# Terminal 1: Backend
cd backend && source venv/bin/activate && uvicorn app.main:app --reload

# Terminal 2: Frontend
cd frontend && npm run dev`}
              />
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center flex-shrink-0 font-semibold">
              2
            </div>
            <div>
              <h3 className="text-content-primary font-medium">Add Tracing to Your Agent</h3>
              <p className="text-content-secondary text-sm mt-1">
                Use the EvalTracer helper class to capture execution steps and send them to the evaluation tool.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center flex-shrink-0 font-semibold">
              3
            </div>
            <div>
              <h3 className="text-content-primary font-medium">View Traces in Dashboard</h3>
              <p className="text-content-secondary text-sm mt-1">
                Navigate to the Traces page to see captured execution flows with visualization.
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Architecture Overview */}
      <Card title="Architecture Overview">
        <div className="bg-primary rounded-lg p-6 border border-divide-subtle">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="text-center">
              <div className="w-24 h-24 rounded-xl bg-blue-500/20 border-2 border-blue-500/50 flex items-center justify-center mb-2">
                <svg className="w-10 h-10 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-content-primary font-medium">Permit Agent</p>
              <p className="text-content-secondary text-xs">:8080</p>
            </div>

            <div className="flex flex-col items-center gap-2">
              <svg className="w-8 h-8 text-content-secondary rotate-90 md:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
              <span className="text-xs text-content-secondary">POST /api/eval/traces</span>
            </div>

            <div className="text-center">
              <div className="w-24 h-24 rounded-xl bg-purple-500/20 border-2 border-purple-500/50 flex items-center justify-center mb-2">
                <svg className="w-10 h-10 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <p className="text-content-primary font-medium">Eval Tool Backend</p>
              <p className="text-content-secondary text-xs">:8000</p>
            </div>

            <div className="flex flex-col items-center gap-2">
              <svg className="w-8 h-8 text-content-secondary rotate-90 md:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
              <span className="text-xs text-content-secondary">REST API</span>
            </div>

            <div className="text-center">
              <div className="w-24 h-24 rounded-xl bg-green-500/20 border-2 border-green-500/50 flex items-center justify-center mb-2">
                <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              </div>
              <p className="text-content-primary font-medium">Eval Tool UI</p>
              <p className="text-content-secondary text-xs">:5173</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Trace Format */}
      <Card title="Trace Payload Format">
        <p className="text-content-secondary mb-4">
          Send execution traces to <code className="text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">POST /api/eval/traces</code> with the following JSON structure:
        </p>
        <CodeBlock id="trace-payload" code={tracePayloadExample} language="json" />

        <div className="mt-6 space-y-4">
          <h4 className="text-content-primary font-medium">Field Descriptions</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="bg-primary rounded-lg p-3 border border-divide-subtle">
              <code className="text-purple-400">session_id</code>
              <p className="text-content-secondary mt-1">Unique identifier for the conversation session</p>
            </div>
            <div className="bg-primary rounded-lg p-3 border border-divide-subtle">
              <code className="text-purple-400">execution_trace</code>
              <p className="text-content-secondary mt-1">Array of steps showing agent flow through nodes</p>
            </div>
            <div className="bg-primary rounded-lg p-3 border border-divide-subtle">
              <code className="text-purple-400">intent_state</code>
              <p className="text-content-secondary mt-1">Final state with collected/missing fields</p>
            </div>
            <div className="bg-primary rounded-lg p-3 border border-divide-subtle">
              <code className="text-purple-400">execution_time</code>
              <p className="text-content-secondary mt-1">Total time in seconds for the execution</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Integration Code */}
      <Card title="Agent Integration Code">
        <p className="text-content-secondary mb-4">
          Add this helper class to your permit agent to capture and send traces:
        </p>
        <CodeBlock id="agent-integration" code={agentIntegrationCode} />
      </Card>

      {/* LangGraph Example */}
      <Card title="LangGraph Integration Example">
        <p className="text-content-secondary mb-4">
          Example of integrating the tracer with a LangGraph workflow:
        </p>
        <CodeBlock id="langgraph-integration" code={langgraphIntegrationCode} />
      </Card>

      {/* Test Run Endpoint */}
      <Card title="Optional: Test Run Endpoint">
        <p className="text-content-secondary mb-4">
          Add this endpoint to your permit agent to allow running test cases from the evaluation tool:
        </p>
        <CodeBlock id="test-run-endpoint" code={testRunEndpointCode} />
      </Card>

      {/* API Endpoints Reference */}
      <Card title="API Endpoints Reference">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-content-secondary border-b border-divide-subtle">
                <th className="pb-3 pr-4">Method</th>
                <th className="pb-3 pr-4">Endpoint</th>
                <th className="pb-3">Description</th>
              </tr>
            </thead>
            <tbody className="text-content-primary">
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-green-400">POST</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/traces</td>
                <td className="py-3 text-content-secondary">Create a new execution trace</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-blue-400">GET</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/traces</td>
                <td className="py-3 text-content-secondary">List all traces with pagination</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-blue-400">GET</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/traces/:id</td>
                <td className="py-3 text-content-secondary">Get a specific trace by ID</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-green-400">POST</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/prompts</td>
                <td className="py-3 text-content-secondary">Create a new prompt version</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-blue-400">GET</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/prompts</td>
                <td className="py-3 text-content-secondary">List all prompts</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-green-400">POST</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/test-cases</td>
                <td className="py-3 text-content-secondary">Create a new test case</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-blue-400">GET</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/test-cases</td>
                <td className="py-3 text-content-secondary">List all test cases</td>
              </tr>
              <tr className="border-b border-divide-subtle">
                <td className="py-3 pr-4"><span className="text-green-400">POST</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/test-cases/:id/run</td>
                <td className="py-3 text-content-secondary">Run a specific test case</td>
              </tr>
              <tr>
                <td className="py-3 pr-4"><span className="text-blue-400">GET</span></td>
                <td className="py-3 pr-4 font-mono text-xs">/api/eval/stats</td>
                <td className="py-3 text-content-secondary">Get dashboard statistics</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
          <p className="text-blue-400 text-sm">
            <strong>Tip:</strong> View the full API documentation at{' '}
            <a
              href="http://localhost:8000/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-blue-300"
            >
              http://localhost:8000/docs
            </a>
            {' '}when the backend is running.
          </p>
        </div>
      </Card>

      {/* Testing */}
      <Card title="Testing the Integration">
        <p className="text-content-secondary mb-4">
          Use curl to test the trace endpoint:
        </p>
        <CodeBlock id="curl-test" code={curlTestCommand} language="bash" />

        <div className="mt-6 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
          <h4 className="text-green-400 font-medium mb-2">Expected Response</h4>
          <pre className="text-sm text-content-secondary">
{`{
  "id": "trace_abc123...",
  "message": "Trace created successfully"
}`}
          </pre>
        </div>
      </Card>

      {/* Troubleshooting */}
      <Card title="Troubleshooting">
        <div className="space-y-4">
          <div className="p-4 bg-primary rounded-lg border border-divide-subtle">
            <h4 className="text-content-primary font-medium mb-2">Connection Refused</h4>
            <p className="text-content-secondary text-sm">
              Make sure MongoDB is running and the backend server is started on port 8000.
            </p>
          </div>
          <div className="p-4 bg-primary rounded-lg border border-divide-subtle">
            <h4 className="text-content-primary font-medium mb-2">CORS Errors</h4>
            <p className="text-content-secondary text-sm">
              The backend is configured to accept requests from localhost:5173 and localhost:3000.
              If using a different port, update the CORS settings in <code className="text-purple-400">backend/app/main.py</code>.
            </p>
          </div>
          <div className="p-4 bg-primary rounded-lg border border-divide-subtle">
            <h4 className="text-content-primary font-medium mb-2">Traces Not Appearing</h4>
            <p className="text-content-secondary text-sm">
              Check that the trace payload matches the expected format. All required fields must be present:
              session_id, user_message, assistant_message, execution_time, execution_trace, and intent_state.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
