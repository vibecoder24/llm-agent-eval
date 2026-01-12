"""Prompt repository for database operations."""

from typing import List, Optional
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId

from app.models.prompt import Prompt, PromptCreate, PromptUpdate


class PromptRepository:
    """Repository for prompt operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.prompts

    async def create(self, prompt: PromptCreate) -> str:
        """Create a new prompt version."""
        prompt_dict = prompt.model_dump()
        prompt_dict["created_at"] = datetime.utcnow()

        # Auto-generate version if not provided
        if not prompt_dict.get("version"):
            latest = await self.get_latest_version(prompt_dict["name"])
            if latest:
                # Increment version
                version_num = int(latest.version.replace("v", "").split(".")[0]) + 1
                prompt_dict["version"] = f"v{version_num}.0"
            else:
                prompt_dict["version"] = "v1.0"

        # If this is marked as active, deactivate others
        if prompt_dict.get("active"):
            await self.collection.update_many(
                {"name": prompt_dict["name"], "active": True},
                {"$set": {"active": False}}
            )

        result = await self.collection.insert_one(prompt_dict)
        return str(result.inserted_id)

    async def get_by_id(self, prompt_id: str) -> Optional[Prompt]:
        """Get prompt by ID."""
        prompt_doc = await self.collection.find_one({"_id": ObjectId(prompt_id)})

        if prompt_doc:
            prompt_doc["_id"] = str(prompt_doc["_id"])
            return Prompt(**prompt_doc)

        return None

    async def get_by_name_and_version(self, name: str, version: str) -> Optional[Prompt]:
        """Get prompt by name and version."""
        prompt_doc = await self.collection.find_one({"name": name, "version": version})

        if prompt_doc:
            prompt_doc["_id"] = str(prompt_doc["_id"])
            return Prompt(**prompt_doc)

        return None

    async def get_active(self, name: str) -> Optional[Prompt]:
        """Get active version of a prompt."""
        prompt_doc = await self.collection.find_one({"name": name, "active": True})

        if prompt_doc:
            prompt_doc["_id"] = str(prompt_doc["_id"])
            return Prompt(**prompt_doc)

        return None

    async def get_latest_version(self, name: str) -> Optional[Prompt]:
        """Get latest version of a prompt."""
        cursor = self.collection.find({"name": name}).sort("created_at", -1).limit(1)

        prompt_doc = await cursor.to_list(length=1)
        if prompt_doc:
            prompt_doc[0]["_id"] = str(prompt_doc[0]["_id"])
            return Prompt(**prompt_doc[0])

        return None

    async def list_versions(self, name: str) -> List[Prompt]:
        """List all versions of a prompt."""
        cursor = self.collection.find({"name": name}).sort("created_at", -1)

        prompts = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            prompts.append(Prompt(**doc))

        return prompts

    async def list_all(self, project_id: Optional[str] = None) -> List[Prompt]:
        """List all prompts."""
        query = {}
        if project_id:
            query["project_id"] = project_id
        cursor = self.collection.find(query).sort("created_at", -1)

        prompts = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            prompts.append(Prompt(**doc))

        return prompts

    async def activate(self, prompt_id: str) -> bool:
        """Activate a prompt version (deactivates others with same name)."""
        prompt = await self.get_by_id(prompt_id)
        if not prompt:
            return False

        # Deactivate all other versions with same name
        await self.collection.update_many(
            {"name": prompt.name, "active": True},
            {"$set": {"active": False}}
        )

        # Activate this version
        result = await self.collection.update_one(
            {"_id": ObjectId(prompt_id)},
            {"$set": {"active": True}}
        )

        return result.modified_count > 0

    async def update(self, prompt_id: str, update: PromptUpdate) -> bool:
        """Update a prompt."""
        update_dict = update.model_dump(exclude_unset=True)

        if not update_dict:
            return False

        # First check if prompt exists
        existing = await self.collection.find_one({"_id": ObjectId(prompt_id)})
        if not existing:
            return False

        result = await self.collection.update_one(
            {"_id": ObjectId(prompt_id)},
            {"$set": update_dict}
        )

        # Return True if prompt exists (even if nothing changed)
        return result.matched_count > 0

    async def delete(self, prompt_id: str) -> bool:
        """Delete a prompt."""
        result = await self.collection.delete_one({"_id": ObjectId(prompt_id)})
        return result.deleted_count > 0
