"""MongoDB connection management."""

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
import logging

from app.config import settings

logger = logging.getLogger(__name__)


class MongoDB:
    """MongoDB connection manager."""

    def __init__(self):
        self.client: AsyncIOMotorClient = None
        self.db: AsyncIOMotorDatabase = None

    async def connect(self):
        """Connect to MongoDB."""
        try:
            logger.info(f"Connecting to MongoDB at {settings.mongodb_url}")
            self.client = AsyncIOMotorClient(
                settings.mongodb_url,
                serverSelectionTimeoutMS=5000  # 5 second timeout
            )

            # Test connection
            await self.client.admin.command('ping')

            self.db = self.client[settings.mongodb_db_name]
            logger.info(f"Connected to database: {settings.mongodb_db_name}")

            # Create indexes
            await self.create_indexes()

        except (ConnectionFailure, ServerSelectionTimeoutError) as e:
            logger.warning(f"Could not connect to MongoDB: {e}. Server will start but database operations will fail.")
            # Don't raise - allow server to start for development/testing without MongoDB
        except Exception as e:
            logger.warning(f"Unexpected error connecting to MongoDB: {e}. Server will start but database operations will fail.")
            # Don't raise - allow server to start for development/testing

    async def close(self):
        """Close MongoDB connection."""
        if self.client:
            self.client.close()
            logger.info("MongoDB connection closed")

    async def create_indexes(self):
        """Create database indexes for optimal performance."""
        logger.info("Creating database indexes...")

        # Traces collection indexes
        await self.db.traces.create_index("session_id")
        await self.db.traces.create_index("test_case_id")
        await self.db.traces.create_index("created_at")
        await self.db.traces.create_index("prompt_version")

        # Prompts collection indexes
        await self.db.prompts.create_index([("name", 1), ("version", 1)], unique=True)
        await self.db.prompts.create_index([("name", 1), ("active", 1)])

        # Test cases collection indexes
        await self.db.test_cases.create_index("name")
        await self.db.test_cases.create_index("tags")
        await self.db.test_cases.create_index("last_run")

        # Evaluations collection indexes
        await self.db.evaluations.create_index("name")
        await self.db.evaluations.create_index("created_at")

        logger.info("Database indexes created successfully")


# Global MongoDB instance
mongodb_client = MongoDB()


async def init_db():
    """Initialize database connection."""
    await mongodb_client.connect()


async def close_db():
    """Close database connection."""
    await mongodb_client.close()


def get_database() -> AsyncIOMotorDatabase:
    """Get database instance."""
    if mongodb_client.db is None:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=503,
            detail="Database not available. Please ensure MongoDB is running and restart the server."
        )
    return mongodb_client.db
