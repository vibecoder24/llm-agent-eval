"""Test case repository for database operations."""

from typing import List, Optional
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId

from app.models.test_case import TestCase, TestCaseCreate, TestCaseUpdate


class TestCaseRepository:
    """Repository for test case operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.test_cases

    async def create(self, test_case: TestCaseCreate) -> str:
        """Create a new test case."""
        test_case_dict = test_case.model_dump()
        test_case_dict["created_at"] = datetime.utcnow()
        test_case_dict["last_run"] = None
        test_case_dict["last_passed"] = None
        test_case_dict["last_trace_id"] = None
        test_case_dict["pass_rate"] = 0.0
        test_case_dict["total_runs"] = 0
        test_case_dict["passed_runs"] = 0

        result = await self.collection.insert_one(test_case_dict)
        return str(result.inserted_id)

    async def get_by_id(self, test_case_id: str) -> Optional[TestCase]:
        """Get test case by ID."""
        test_case_doc = await self.collection.find_one({"_id": ObjectId(test_case_id)})

        if test_case_doc:
            test_case_doc["_id"] = str(test_case_doc["_id"])
            return TestCase(**test_case_doc)

        return None

    async def list(
        self,
        skip: int = 0,
        limit: int = 50,
        tags: Optional[List[str]] = None,
        search: Optional[str] = None,
        project_id: Optional[str] = None,
    ) -> List[TestCase]:
        """List test cases with optional filters."""
        query = {}

        if project_id:
            query["project_id"] = project_id

        if tags:
            query["tags"] = {"$all": tags}

        if search:
            query["$or"] = [
                {"name": {"$regex": search, "$options": "i"}},
                {"description": {"$regex": search, "$options": "i"}},
            ]

        cursor = self.collection.find(query).sort("created_at", -1).skip(skip).limit(limit)

        test_cases = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            test_cases.append(TestCase(**doc))

        return test_cases

    async def count(self, tags: Optional[List[str]] = None, project_id: Optional[str] = None) -> int:
        """Count test cases with optional filters."""
        query = {}

        if project_id:
            query["project_id"] = project_id

        if tags:
            query["tags"] = {"$all": tags}

        return await self.collection.count_documents(query)

    async def update(self, test_case_id: str, update: TestCaseUpdate) -> bool:
        """Update a test case."""
        update_dict = update.model_dump(exclude_unset=True)

        if not update_dict:
            return False

        result = await self.collection.update_one(
            {"_id": ObjectId(test_case_id)},
            {"$set": update_dict}
        )

        return result.modified_count > 0

    async def update_stats(
        self,
        test_case_id: str,
        passed: bool,
        trace_id: str,
    ) -> bool:
        """Update test case statistics after a run."""
        test_case = await self.get_by_id(test_case_id)
        if not test_case:
            return False

        new_total = test_case.total_runs + 1
        new_passed = test_case.passed_runs + (1 if passed else 0)
        new_pass_rate = new_passed / new_total if new_total > 0 else 0.0

        result = await self.collection.update_one(
            {"_id": ObjectId(test_case_id)},
            {
                "$set": {
                    "last_run": datetime.utcnow(),
                    "last_passed": passed,
                    "last_trace_id": trace_id,
                    "pass_rate": new_pass_rate,
                    "total_runs": new_total,
                    "passed_runs": new_passed,
                }
            }
        )

        return result.modified_count > 0

    async def delete(self, test_case_id: str) -> bool:
        """Delete a test case."""
        result = await self.collection.delete_one({"_id": ObjectId(test_case_id)})
        return result.deleted_count > 0

    async def get_all_tags(self) -> List[str]:
        """Get all unique tags across test cases."""
        tags = await self.collection.distinct("tags")
        return sorted(tags)
