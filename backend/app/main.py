"""Main FastAPI application."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.config import settings
from app.db.connection import mongodb_client, init_db, close_db

# Configure logging
logging.basicConfig(
    level=getattr(logging, settings.log_level),
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events."""
    # Startup
    logger.info("Starting Agent Evaluation Tool API...")
    await init_db()
    logger.info("Database initialized successfully")

    yield

    # Shutdown
    logger.info("Shutting down...")
    await close_db()
    logger.info("Database connections closed")


# Create FastAPI app
app = FastAPI(
    title="Agent Evaluation Tool API",
    description="API for evaluating and testing LangGraph agents",
    version="0.1.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Agent Evaluation Tool API",
        "version": "0.1.0",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}


# Import and include routers
from app.routes import traces, prompts, test_cases, evaluations, stats, experiments, test_runs, projects

app.include_router(projects.router, prefix="/api/eval", tags=["projects"])
app.include_router(traces.router, prefix="/api/eval", tags=["traces"])
app.include_router(prompts.router, prefix="/api/eval", tags=["prompts"])
app.include_router(test_cases.router, prefix="/api/eval", tags=["test-cases"])
app.include_router(test_runs.router, prefix="/api/eval", tags=["test-runs"])
app.include_router(evaluations.router, prefix="/api/eval", tags=["evaluations"])
app.include_router(stats.router, prefix="/api/eval", tags=["stats"])
app.include_router(experiments.router, prefix="/api/eval", tags=["experiments"])
