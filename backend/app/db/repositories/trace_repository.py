"""Trace repository for database operations (Langfuse-inspired)."""

from typing import List, Optional, Dict, Any, Tuple
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
import pymongo

from app.models.trace import Trace, TraceCreate, TraceUpdate, TraceFilter, Score, Annotation, UsageSummary
from app.models.observation import Observation, ObservationCreate, ObservationType


class TraceRepository:
    """Repository for trace operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.traces = db.traces
        self.observations = db.observations

    # ============================================
    # Trace CRUD
    # ============================================

    async def create(self, trace: TraceCreate) -> str:
        """Create a new trace."""
        trace_dict = trace.model_dump()
        trace_dict["created_at"] = datetime.utcnow()

        # Initialize empty scores and annotations
        trace_dict.setdefault("scores", [])
        trace_dict.setdefault("annotations", [])
        trace_dict.setdefault("tags", [])
        trace_dict.setdefault("metadata", {})

        # Set start_time if not provided
        if not trace_dict.get("start_time"):
            trace_dict["start_time"] = trace_dict["created_at"]

        result = await self.traces.insert_one(trace_dict)
        return str(result.inserted_id)

    async def get_by_id(self, trace_id: str, include_observations: bool = False) -> Optional[Trace]:
        """Get trace by ID, optionally with aggregated usage from observations."""
        trace_doc = await self.traces.find_one({"_id": ObjectId(trace_id)})

        if not trace_doc:
            return None

        trace_doc["_id"] = str(trace_doc["_id"])

        # Compute usage from observations
        if include_observations:
            usage = await self._compute_usage(trace_id)
            trace_doc["usage"] = usage.model_dump() if usage else None

            # Count observations
            obs_count = await self.observations.count_documents({"trace_id": trace_id})
            trace_doc["observation_count"] = obs_count

        # Compute latency
        if trace_doc.get("start_time") and trace_doc.get("end_time"):
            start = trace_doc["start_time"]
            end = trace_doc["end_time"]
            if isinstance(start, datetime) and isinstance(end, datetime):
                trace_doc["latency_ms"] = (end - start).total_seconds() * 1000
        elif trace_doc.get("execution_time"):
            trace_doc["latency_ms"] = trace_doc["execution_time"] * 1000

        return Trace(**trace_doc)

    async def update(self, trace_id: str, update: TraceUpdate) -> bool:
        """Update a trace."""
        update_dict = update.model_dump(exclude_unset=True)

        if not update_dict:
            return False

        # Check if trace exists
        existing = await self.traces.find_one({"_id": ObjectId(trace_id)})
        if not existing:
            return False

        result = await self.traces.update_one(
            {"_id": ObjectId(trace_id)},
            {"$set": update_dict}
        )

        return result.matched_count > 0

    async def delete(self, trace_id: str) -> bool:
        """Delete a trace and its observations."""
        # Delete observations first
        await self.observations.delete_many({"trace_id": trace_id})

        result = await self.traces.delete_one({"_id": ObjectId(trace_id)})
        return result.deleted_count > 0

    # ============================================
    # Filtering & Listing
    # ============================================

    async def list_with_filter(self, filter: TraceFilter) -> Tuple[List[Trace], int]:
        """List traces with advanced filtering. Returns (traces, total_count)."""
        query: Dict[str, Any] = {}

        # Build query
        if filter.project_id:
            query["project_id"] = filter.project_id
        if filter.session_id:
            query["session_id"] = filter.session_id
        if filter.user_id:
            query["user_id"] = filter.user_id
        if filter.environment:
            query["environment"] = filter.environment
        if filter.status:
            query["status"] = filter.status
        if filter.name:
            query["name"] = {"$regex": filter.name, "$options": "i"}

        # Tags filter (match any)
        if filter.tags:
            query["tags"] = {"$in": filter.tags}

        # Time range
        if filter.start_time_gte or filter.start_time_lte:
            time_query = {}
            if filter.start_time_gte:
                time_query["$gte"] = filter.start_time_gte
            if filter.start_time_lte:
                time_query["$lte"] = filter.start_time_lte
            query["created_at"] = time_query

        # Get total count
        total = await self.traces.count_documents(query)

        # Sorting
        sort_dir = pymongo.DESCENDING if filter.order_dir == "desc" else pymongo.ASCENDING
        sort_field = filter.order_by if filter.order_by else "created_at"

        # Execute query
        cursor = (
            self.traces.find(query)
            .sort(sort_field, sort_dir)
            .skip(filter.offset)
            .limit(filter.limit)
        )

        traces = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            # Compute latency
            if doc.get("execution_time"):
                doc["latency_ms"] = doc["execution_time"] * 1000
            traces.append(Trace(**doc))

        return traces, total

    async def list(
        self,
        skip: int = 0,
        limit: int = 50,
        session_id: Optional[str] = None,
        test_case_id: Optional[str] = None,
        prompt_version: Optional[str] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        project_id: Optional[str] = None,
    ) -> List[Trace]:
        """List traces with optional filters (legacy method)."""
        filter = TraceFilter(
            project_id=project_id,
            session_id=session_id,
            start_time_gte=start_date,
            start_time_lte=end_date,
            limit=limit,
            offset=skip,
        )

        # Add legacy fields
        query: Dict[str, Any] = {}
        if test_case_id:
            query["test_case_id"] = test_case_id
        if prompt_version:
            query["prompt_version"] = prompt_version

        traces, _ = await self.list_with_filter(filter)
        return traces

    async def count(
        self,
        session_id: Optional[str] = None,
        test_case_id: Optional[str] = None,
        project_id: Optional[str] = None,
    ) -> int:
        """Count traces with optional filters."""
        query: Dict[str, Any] = {}

        if project_id:
            query["project_id"] = project_id
        if session_id:
            query["session_id"] = session_id
        if test_case_id:
            query["test_case_id"] = test_case_id

        return await self.traces.count_documents(query)

    # ============================================
    # Scores & Annotations
    # ============================================

    async def add_score(self, trace_id: str, score: Score) -> bool:
        """Add a score to a trace."""
        result = await self.traces.update_one(
            {"_id": ObjectId(trace_id)},
            {"$push": {"scores": score.model_dump()}}
        )
        return result.modified_count > 0

    async def add_annotation(self, trace_id: str, annotation: Annotation) -> bool:
        """Add an annotation to a trace."""
        result = await self.traces.update_one(
            {"_id": ObjectId(trace_id)},
            {"$push": {"annotations": annotation.model_dump()}}
        )
        return result.modified_count > 0

    async def update_tags(self, trace_id: str, tags: List[str]) -> bool:
        """Update tags on a trace."""
        result = await self.traces.update_one(
            {"_id": ObjectId(trace_id)},
            {"$set": {"tags": tags}}
        )
        return result.matched_count > 0

    async def update_metadata(self, trace_id: str, metadata: Dict[str, Any]) -> bool:
        """Merge metadata on a trace."""
        result = await self.traces.update_one(
            {"_id": ObjectId(trace_id)},
            {"$set": {f"metadata.{k}": v for k, v in metadata.items()}}
        )
        return result.matched_count > 0

    # ============================================
    # Observations
    # ============================================

    async def create_observation(self, observation: ObservationCreate) -> str:
        """Create an observation."""
        obs_dict = observation.model_dump()
        obs_dict["created_at"] = datetime.utcnow()

        if not obs_dict.get("start_time"):
            obs_dict["start_time"] = obs_dict["created_at"]

        result = await self.observations.insert_one(obs_dict)
        return str(result.inserted_id)

    async def get_observation(self, observation_id: str) -> Optional[Observation]:
        """Get an observation by ID."""
        doc = await self.observations.find_one({"_id": ObjectId(observation_id)})
        if doc:
            doc["_id"] = str(doc["_id"])
            return Observation(**doc)
        return None

    async def list_observations(self, trace_id: str) -> List[Observation]:
        """List all observations for a trace."""
        cursor = self.observations.find({"trace_id": trace_id}).sort("start_time", 1)

        observations = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            observations.append(Observation(**doc))

        return observations

    async def update_observation(self, observation_id: str, update: Dict[str, Any]) -> bool:
        """Update an observation."""
        result = await self.observations.update_one(
            {"_id": ObjectId(observation_id)},
            {"$set": update}
        )
        return result.matched_count > 0

    # ============================================
    # Aggregation & Analytics
    # ============================================

    async def _compute_usage(self, trace_id: str) -> Optional[UsageSummary]:
        """Compute aggregated usage from observations."""
        pipeline = [
            {"$match": {"trace_id": trace_id, "type": "generation"}},
            {
                "$group": {
                    "_id": None,
                    "total_tokens": {"$sum": {"$ifNull": ["$usage.total_tokens", 0]}},
                    "prompt_tokens": {"$sum": {"$ifNull": ["$usage.input_tokens", 0]}},
                    "completion_tokens": {"$sum": {"$ifNull": ["$usage.output_tokens", 0]}},
                    "total_cost": {"$sum": {"$ifNull": ["$cost.total_cost", 0]}},
                    "generation_count": {"$sum": 1},
                }
            }
        ]

        result = await self.observations.aggregate(pipeline).to_list(1)

        if result:
            return UsageSummary(
                total_tokens=result[0].get("total_tokens", 0),
                prompt_tokens=result[0].get("prompt_tokens", 0),
                completion_tokens=result[0].get("completion_tokens", 0),
                total_cost=result[0].get("total_cost") or None,
                generation_count=result[0].get("generation_count", 0),
            )
        return None

    async def get_unique_tags(self, project_id: Optional[str] = None) -> List[str]:
        """Get all unique tags used in traces."""
        match_stage = {"project_id": project_id} if project_id else {}

        pipeline = [
            {"$match": match_stage} if match_stage else {"$match": {}},
            {"$unwind": "$tags"},
            {"$group": {"_id": "$tags"}},
            {"$sort": {"_id": 1}},
        ]

        result = await self.traces.aggregate(pipeline).to_list(100)
        return [r["_id"] for r in result if r["_id"]]

    async def get_trace_stats(self, project_id: Optional[str] = None) -> Dict[str, Any]:
        """Get aggregate stats for traces."""
        match_stage = {"project_id": project_id} if project_id else {}

        pipeline = [
            {"$match": match_stage} if match_stage else {"$match": {}},
            {
                "$group": {
                    "_id": None,
                    "total_traces": {"$sum": 1},
                    "avg_latency_ms": {"$avg": {"$multiply": ["$execution_time", 1000]}},
                    "success_count": {
                        "$sum": {"$cond": [{"$eq": ["$status", "success"]}, 1, 0]}
                    },
                    "error_count": {
                        "$sum": {"$cond": [{"$eq": ["$status", "error"]}, 1, 0]}
                    },
                }
            }
        ]

        result = await self.traces.aggregate(pipeline).to_list(1)

        if result:
            return {
                "total_traces": result[0].get("total_traces", 0),
                "avg_latency_ms": result[0].get("avg_latency_ms"),
                "success_count": result[0].get("success_count", 0),
                "error_count": result[0].get("error_count", 0),
            }
        return {"total_traces": 0, "avg_latency_ms": None, "success_count": 0, "error_count": 0}
