"""Test run repository for database operations."""

from typing import List, Optional
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId

from app.models.test_run import TestRun, TestRunCreate, TestRunSummary


class TestRunRepository:
    """Repository for test run operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.test_runs

    async def create(self, test_run: TestRunCreate) -> str:
        """Create a new test run record."""
        test_run_dict = test_run.model_dump()
        test_run_dict["created_at"] = datetime.utcnow()

        result = await self.collection.insert_one(test_run_dict)
        return str(result.inserted_id)

    async def get_by_id(self, run_id: str) -> Optional[TestRun]:
        """Get a test run by ID."""
        doc = await self.collection.find_one({"_id": ObjectId(run_id)})

        if doc:
            doc["_id"] = str(doc["_id"])
            return TestRun(**doc)

        return None

    async def list(
        self,
        skip: int = 0,
        limit: int = 50,
        test_case_id: Optional[str] = None,
        passed: Optional[bool] = None,
        prompt_version: Optional[str] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
    ) -> List[TestRun]:
        """List test runs with optional filters."""
        query = {}

        if test_case_id:
            query["test_case_id"] = test_case_id

        if passed is not None:
            query["passed"] = passed

        if prompt_version:
            query["prompt_version"] = prompt_version

        if start_date or end_date:
            query["created_at"] = {}
            if start_date:
                query["created_at"]["$gte"] = start_date
            if end_date:
                query["created_at"]["$lte"] = end_date

        cursor = self.collection.find(query).sort("created_at", -1).skip(skip).limit(limit)

        runs = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            runs.append(TestRun(**doc))

        return runs

    async def list_by_test_case(
        self,
        test_case_id: str,
        skip: int = 0,
        limit: int = 20
    ) -> List[TestRun]:
        """Get all runs for a specific test case."""
        return await self.list(skip=skip, limit=limit, test_case_id=test_case_id)

    async def count(
        self,
        test_case_id: Optional[str] = None,
        passed: Optional[bool] = None,
    ) -> int:
        """Count test runs with optional filters."""
        query = {}

        if test_case_id:
            query["test_case_id"] = test_case_id

        if passed is not None:
            query["passed"] = passed

        return await self.collection.count_documents(query)

    async def get_summary(self, test_case_id: Optional[str] = None) -> TestRunSummary:
        """Get summary statistics for test runs."""
        match_stage = {}
        if test_case_id:
            match_stage["test_case_id"] = test_case_id

        pipeline = [
            {"$match": match_stage} if match_stage else {"$match": {}},
            {
                "$group": {
                    "_id": None,
                    "total_runs": {"$sum": 1},
                    "passed_runs": {"$sum": {"$cond": ["$passed", 1, 0]}},
                    "avg_execution_time": {"$avg": "$execution_time"},
                    "avg_field_match_score": {"$avg": "$field_match_score"},
                }
            }
        ]

        cursor = self.collection.aggregate(pipeline)
        result = await cursor.to_list(length=1)

        if result:
            data = result[0]
            total = data.get("total_runs", 0)
            passed = data.get("passed_runs", 0)
            return TestRunSummary(
                total_runs=total,
                passed_runs=passed,
                failed_runs=total - passed,
                pass_rate=passed / total if total > 0 else 0.0,
                avg_execution_time=data.get("avg_execution_time", 0.0) or 0.0,
                avg_field_match_score=data.get("avg_field_match_score", 0.0) or 0.0,
            )

        return TestRunSummary()

    async def get_recent_runs(self, limit: int = 10) -> List[TestRun]:
        """Get the most recent test runs."""
        return await self.list(skip=0, limit=limit)

    async def delete(self, run_id: str) -> bool:
        """Delete a test run."""
        result = await self.collection.delete_one({"_id": ObjectId(run_id)})
        return result.deleted_count > 0

    async def delete_by_test_case(self, test_case_id: str) -> int:
        """Delete all runs for a test case."""
        result = await self.collection.delete_many({"test_case_id": test_case_id})
        return result.deleted_count

    async def get_runs_by_prompt_version(
        self,
        prompt_version: str,
        limit: int = 50
    ) -> List[TestRun]:
        """Get all runs for a specific prompt version."""
        return await self.list(skip=0, limit=limit, prompt_version=prompt_version)
