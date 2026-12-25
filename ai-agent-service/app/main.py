from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
from app.config import settings
from app.routers import cv_analysis, interview
from prometheus_fastapi_instrumentator import Instrumentator
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO if settings.LOG_LEVEL == "INFO" else logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="HR Platform - AI Agent Service",
    description="AI-powered CV analysis and interview service",
    version="1.0.0",
    docs_url="/docs" if settings.ENVIRONMENT == "development" else None
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Prometheus Instrumentation
Instrumentator().instrument(app).expose(app)

# Health check
@app.get("/health")
async def health_check():
    return {
        "status": "OK",
        "service": "ai-agent-service",
        "version": "1.0.0"
    }

# Include routers
app.include_router(cv_analysis.router, prefix="/ai", tags=["CV Analysis"])
app.include_router(interview.router, prefix="/ai", tags=["Interview"])

# Compatibility route when a proxy strips /ai prefix for websocket upgrades.
app.include_router(interview.router, tags=["Interview Compatibility"])

# Root endpoint
@app.get("/")
async def root():
    return {
        "message": "HR Platform - AI Agent Service",
        "version": "1.0.0",
        "docs": "/docs" if settings.ENVIRONMENT == "development" else "disabled"
    }

if __name__ == "__main__":
    logger.info(f"Starting AI Agent Service on port {settings.PORT}")
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.ENVIRONMENT == "development"
    )
