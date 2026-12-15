"""FastAPI application entrypoint with startup lifespan model loading."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import SERVICE_VERSION
from app.core.model_registry import registry

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    registry.load_all()
    yield


app = FastAPI(
    title="IUH Attendance AI Analytics Service",
    description="Custom-trained ML models for Early Exam-Ban Risk Prediction (XGBoost + SHAP) and Attendance Fraud Detection (Isolation Forest + XGBoost).",
    version=SERVICE_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
