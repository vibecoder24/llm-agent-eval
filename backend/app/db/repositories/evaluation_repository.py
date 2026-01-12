"""Evaluation repository for database operations."""

from typing import List, Optional
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId

from app.models.evaluation import Evaluation, EvaluationCreate, EvaluationRun


class EvaluationRepository:
    """Repository for evaluation operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.evaluations

    async def create(self, evaluation: EvaluationCreate) -> str:
        """Create a new evaluation."""
        evaluation_dict = evaluation.model_dump()
        evaluation_dict["created_at"] = datetime.utcnow()
        evaluation_dict["runs"] = []

        result = await self.collection.insert_one(evaluation_dict)
        return str(result.inserted_id)

    async def get_by_id(self, evaluation_id: str) -> Optional[Evaluation]:
        """Get evaluation by ID."""
        eval_doc = await self.collection.find_one({"_id": ObjectId(evaluation_id)})

        if eval_doc:
            eval_doc["_id"] = str(eval_doc["_id"])
            return Evaluation(**eval_doc)

        return None

    async def list(self, skip: int = 0, limit: int = 50) -> List[Evaluation]:
        """List evaluations."""
        cursor = self.collection.find({}).sort("created_at", -1).skip(skip).limit(limit)

        evaluations = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            evaluations.append(Evaluation(**doc))

        return evaluations

    async def count(self) -> int:
        """Count evaluations."""
        return await self.collection.count_documents({})

    async def add_run(self, evaluation_id: str, run: EvaluationRun) -> bool:
        """Add a run to an evaluation."""
        run_dict = run.model_dump()

        result = await self.collection.update_one(
            {"_id": ObjectId(evaluation_id)},
            {"$push": {"runs": run_dict}}
        )

        return result.modified_count > 0

    async def get_latest_run(self, evaluation_id: str) -> Optional[EvaluationRun]:
        """Get the latest run for an evaluation."""
        eval_doc = await self.collection.find_one(
            {"_id": ObjectId(evaluation_id)},
            {"runs": {"$slice": -1}}
        )

        if eval_doc and eval_doc.get("runs"):
            return EvaluationRun(**eval_doc["runs"][0])

        return None

    async def delete(self, evaluation_id: str) -> bool:
        """Delete an evaluation."""
        result = await self.collection.delete_one({"_id": ObjectId(evaluation_id)})
        return result.deleted_count > 0
