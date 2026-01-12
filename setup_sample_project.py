"""
Setup script to create a sample project in the eval tool for testing.
"""

import asyncio
import httpx
import json

EVAL_SERVER = "http://localhost:8000"
AGENT_URL = "http://localhost:8080"

async def main():
    async with httpx.AsyncClient(timeout=30.0) as client:

        # =================================================================
        # STEP 1: Create a new project
        # =================================================================
        print("\n" + "="*60)
        print("STEP 1: Creating project...")
        print("="*60)

        project_data = {
            "name": "Info Extraction Agent",
            "description": "Sample LangGraph agent that extracts structured information from user messages",
            "agent_endpoint": AGENT_URL
        }

        response = await client.post(f"{EVAL_SERVER}/api/eval/projects", json=project_data)
        if response.status_code == 200:
            project = response.json()
            project_id = project.get("id") or project.get("_id")
            print(f"  Created project: {project_id}")
        else:
            print(f"  Failed: {response.status_code} - {response.text}")
            # Try to get existing project
            response = await client.get(f"{EVAL_SERVER}/api/eval/projects")
            projects = response.json()
            for p in projects:
                if p.get("name") == "Info Extraction Agent":
                    project_id = p.get("_id")
                    print(f"  Using existing project: {project_id}")
                    break
            else:
                print("  Could not find or create project!")
                return

        # =================================================================
        # STEP 2: Create prompts
        # =================================================================
        print("\n" + "="*60)
        print("STEP 2: Creating prompts...")
        print("="*60)

        prompts = [
            {
                "name": "system_prompt",
                "prompt_type": "system",
                "content": """You are a helpful assistant that extracts structured information from user messages.

Your task is to identify and extract:
- Names (people, companies, products)
- Dates and times
- Locations (addresses, cities, countries)
- Numbers (quantities, prices, measurements)
- Intent (what the user wants to do)

Be accurate and only extract information that is explicitly stated.""",
                "description": "Main system prompt for the extraction agent",
                "active": True,
                "project_id": project_id,
                "parameters": {
                    "temperature": 0.3,
                    "max_tokens": 1000,
                    "model": "gpt-4o-mini"
                }
            },
            {
                "name": "extraction_prompt",
                "prompt_type": "extractor",
                "content": """Extract structured information from the following message.

MESSAGE: {message}

Return a JSON object with these fields (only include fields that are present):
- names: list of names mentioned
- dates: list of dates/times mentioned
- locations: list of locations mentioned
- numbers: list of numbers with their context
- intent: the main intent of the message

Return ONLY valid JSON, no other text.""",
                "description": "Prompt for extracting structured data from messages",
                "active": True,
                "project_id": project_id,
                "parameters": {
                    "temperature": 0.1,
                    "max_tokens": 500,
                    "model": "gpt-4o-mini"
                }
            },
            {
                "name": "validation_prompt",
                "prompt_type": "validator",
                "content": """Validate the extracted information for accuracy.

Original message: {message}
Extracted data: {extracted}

Check if the extraction is accurate and complete. Return validated JSON.""",
                "description": "Prompt for validating extracted information",
                "active": True,
                "project_id": project_id,
                "parameters": {
                    "temperature": 0.1,
                    "max_tokens": 500,
                    "model": "gpt-4o-mini"
                }
            }
        ]

        for prompt in prompts:
            response = await client.post(f"{EVAL_SERVER}/api/eval/prompts", json=prompt)
            if response.status_code == 201:
                result = response.json()
                print(f"  Created prompt: {prompt['name']} (ID: {result.get('id')})")
            else:
                print(f"  Prompt {prompt['name']}: {response.status_code} - may already exist")

        # =================================================================
        # STEP 3: Create test cases
        # =================================================================
        print("\n" + "="*60)
        print("STEP 3: Creating test cases...")
        print("="*60)

        test_cases = [
            {
                "name": "Basic Name & Location Extraction",
                "description": "Test extraction of names and locations from a simple message",
                "input_message": "Hi, I'm John Smith from New York. I'd like to schedule a meeting.",
                "expected_output": {
                    "names": ["John Smith"],
                    "locations": ["New York"],
                    "intent": "booking"
                },
                "tags": ["extraction", "names", "locations"],
                "project_id": project_id
            },
            {
                "name": "Number & Date Extraction",
                "description": "Test extraction of numbers and dates",
                "input_message": "I need to order 50 items for delivery on 01/15/2024. The total should be $500.",
                "expected_output": {
                    "numbers": ["50", "$500"],
                    "dates": ["01/15/2024"],
                    "intent": "purchase"
                },
                "tags": ["extraction", "numbers", "dates"],
                "project_id": project_id
            },
            {
                "name": "Support Request Intent",
                "description": "Test detection of support intent",
                "input_message": "I'm having an issue with my account. Can you help me reset my password?",
                "expected_output": {
                    "intent": "support"
                },
                "tags": ["extraction", "intent"],
                "project_id": project_id
            },
            {
                "name": "Complex Multi-Entity Message",
                "description": "Test extraction from message with multiple entities",
                "input_message": "Meeting with Sarah Johnson and Mike Chen at the San Francisco office on March 15th to discuss the 2024 budget of $1.5 million.",
                "expected_output": {
                    "names": ["Sarah Johnson", "Mike Chen"],
                    "locations": ["San Francisco"],
                    "dates": ["March 15th"],
                    "numbers": ["$1.5 million", "2024"],
                    "intent": "booking"
                },
                "tags": ["extraction", "complex"],
                "project_id": project_id
            },
            {
                "name": "Inquiry Intent Detection",
                "description": "Test detection of inquiry/question intent",
                "input_message": "What are your store hours? I'd like to know when I can visit the downtown location.",
                "expected_output": {
                    "intent": "inquiry",
                    "locations": ["downtown"]
                },
                "tags": ["extraction", "intent"],
                "project_id": project_id
            }
        ]

        created_test_ids = []
        for test_case in test_cases:
            response = await client.post(f"{EVAL_SERVER}/api/eval/test-cases", json=test_case)
            if response.status_code == 201:
                result = response.json()
                test_id = result.get("id")
                created_test_ids.append(test_id)
                print(f"  Created test case: {test_case['name']} (ID: {test_id})")
            else:
                print(f"  Test case {test_case['name']}: {response.status_code}")

        # =================================================================
        # STEP 4: Run tests!
        # =================================================================
        print("\n" + "="*60)
        print("STEP 4: Running tests...")
        print("="*60)

        if not created_test_ids:
            # Get existing test cases
            response = await client.get(f"{EVAL_SERVER}/api/eval/test-cases?project_id={project_id}")
            test_cases_list = response.json()
            created_test_ids = [tc["_id"] for tc in test_cases_list[:3]]  # Run first 3

        for test_id in created_test_ids[:3]:  # Run first 3 tests
            print(f"\n  Running test: {test_id}")
            try:
                response = await client.post(
                    f"{EVAL_SERVER}/api/eval/test-cases/{test_id}/run",
                    json={"timeout": 30.0}
                )
                if response.status_code == 200:
                    result = response.json()
                    status = "PASSED" if result.get("passed") else "FAILED"
                    score = result.get("field_match_score", 0)
                    print(f"    Status: {status}")
                    print(f"    Score: {score:.1%}")
                    print(f"    Matched: {result.get('matched_fields', [])}")
                    if result.get("mismatched_fields"):
                        print(f"    Mismatched: {result.get('mismatched_fields', [])}")
                else:
                    print(f"    Error: {response.status_code}")
            except Exception as e:
                print(f"    Exception: {e}")

        # =================================================================
        # SUMMARY
        # =================================================================
        print("\n" + "="*60)
        print("SETUP COMPLETE!")
        print("="*60)
        print(f"""
Project ID: {project_id}
Agent URL: {AGENT_URL}
Eval Tool: {EVAL_SERVER}

You can now:
1. Open http://localhost:5173 in your browser
2. Select the "Info Extraction Agent" project
3. Go to Prompts to edit prompts
4. Go to Test Cases to run tests
5. Changes to prompts will be sent to the agent as prompt_overrides!
""")


if __name__ == "__main__":
    asyncio.run(main())
