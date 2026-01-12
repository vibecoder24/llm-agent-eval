"""
Test script to verify prompt_overrides are being sent to the agent.

This script:
1. Starts a mock agent server that logs received prompt_overrides
2. Creates a test case
3. Runs the test through the eval tool
4. Verifies prompt_overrides were received
"""

import asyncio
import httpx
import json
from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import uvicorn
import threading
import time

# Store received requests for verification
received_requests = []

# Mock Agent Server
mock_app = FastAPI()

class AgentRequest(BaseModel):
    session_id: str
    message: str
    prompt_version: Optional[str] = None
    prompt_overrides: Optional[Dict[str, str]] = None

class AgentResponse(BaseModel):
    assistant_message: str
    collected_fields: Dict[str, Any] = {}
    execution_trace: List[Dict[str, Any]] = []

@mock_app.post("/api/test-run")
async def mock_agent(request: AgentRequest):
    """Mock agent that logs received prompt_overrides."""
    received_requests.append({
        "session_id": request.session_id,
        "message": request.message,
        "prompt_version": request.prompt_version,
        "prompt_overrides": request.prompt_overrides,
        "has_overrides": request.prompt_overrides is not None,
        "override_count": len(request.prompt_overrides) if request.prompt_overrides else 0
    })

    print("\n" + "="*60)
    print("MOCK AGENT RECEIVED REQUEST:")
    print(f"  Session ID: {request.session_id}")
    print(f"  Message: {request.message}")
    print(f"  Has prompt_overrides: {request.prompt_overrides is not None}")
    if request.prompt_overrides:
        print(f"  Number of overrides: {len(request.prompt_overrides)}")
        for name in request.prompt_overrides.keys():
            content_preview = request.prompt_overrides[name][:50] + "..." if len(request.prompt_overrides[name]) > 50 else request.prompt_overrides[name]
            print(f"    - {name}: {content_preview}")
    print("="*60 + "\n")

    return AgentResponse(
        assistant_message="Mock response - received your message",
        collected_fields={"test_field": "test_value"},
        execution_trace=[
            {"node": "mock_node", "timestamp": "2024-01-01T00:00:00Z", "message": "Processed"}
        ]
    )

def run_mock_server():
    """Run the mock server in a thread."""
    uvicorn.run(mock_app, host="0.0.0.0", port=8080, log_level="warning")

async def main():
    # Start mock server in background
    print("Starting mock agent server on port 8080...")
    server_thread = threading.Thread(target=run_mock_server, daemon=True)
    server_thread.start()
    time.sleep(2)  # Wait for server to start

    async with httpx.AsyncClient(timeout=30.0) as client:
        # Step 1: Check if test cases exist
        print("\n1. Checking existing test cases...")
        response = await client.get("http://localhost:8000/api/eval/test-cases?project_id=6960c395c5ccd2c5f42137b5")
        test_cases = response.json()
        print(f"   Found {len(test_cases)} test cases")

        if not test_cases:
            # Create a test case
            print("\n2. Creating a test case...")
            test_case_data = {
                "name": "Prompt Override Test",
                "description": "Test to verify prompt_overrides are sent",
                "input_message": "I need an HVAC permit for 123 Main St",
                "expected_output": {"permit_type": "HVAC", "address": "123 Main St"},
                "tags": ["test", "prompt-override"],
                "project_id": "6960c395c5ccd2c5f42137b5"
            }
            response = await client.post(
                "http://localhost:8000/api/eval/test-cases",
                json=test_case_data
            )
            result = response.json()
            test_case_id = result.get("id")
            print(f"   Created test case: {test_case_id}")
        else:
            test_case_id = test_cases[0]["_id"]
            print(f"   Using existing test case: {test_case_id}")

        # Step 2: Run the test case
        print("\n3. Running test case (this will trigger prompt_overrides)...")
        try:
            response = await client.post(
                f"http://localhost:8000/api/eval/test-cases/{test_case_id}/run",
                json={"timeout": 30.0}
            )
            if response.status_code == 200:
                result = response.json()
                print(f"   Test completed: passed={result.get('passed')}")
            else:
                print(f"   Test request returned: {response.status_code}")
                print(f"   Response: {response.text[:200]}")
        except Exception as e:
            print(f"   Test execution error: {e}")

        # Step 3: Check what the mock agent received
        print("\n4. Verifying prompt_overrides were received...")
        if received_requests:
            last_request = received_requests[-1]
            print(f"   ✓ Mock agent received {len(received_requests)} request(s)")
            print(f"   ✓ Has prompt_overrides: {last_request['has_overrides']}")
            if last_request['prompt_overrides']:
                print(f"   ✓ Number of prompts sent: {last_request['override_count']}")
                print(f"   ✓ Prompt names: {list(last_request['prompt_overrides'].keys())}")
                print("\n   SUCCESS! Prompt overrides are being sent to the agent!")
            else:
                print("\n   ⚠ prompt_overrides was None or empty")
                print("   This might mean no active prompts exist for the project")
        else:
            print("   ✗ No requests received by mock agent")
            print("   Check if the eval tool is configured to use port 8080")

if __name__ == "__main__":
    asyncio.run(main())
