"""Pydantic v2 request and response schemas for AI Analytics Service."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class RiskStudentInput(BaseModel):
    student_id: str
    sessions_held: int = Field(ge=0, default=0)
    progress_ratio: float = Field(ge=0.0, le=1.0)
    absence_rate: float = Field(ge=0.0, le=1.0)
    excused_rate: float = Field(ge=0.0, le=1.0)
    max_absence_streak: int = Field(ge=0)
    recent_absence_rate: float = Field(ge=0.0, le=1.0)
    attendance_trend: float = Field(ge=-1.0, le=1.0)
    late_reopen_ratio: float = Field(ge=0.0, le=1.0)
    avg_scan_delay_sec: float = Field(ge=0.0)
    early_morning_ratio: float = Field(ge=0.0, le=1.0)
    remaining_allowed_absences: int
    past_avg_attendance_rate: float = Field(ge=0.0, le=1.0, default=0.85)
    class_avg_attendance_rate: float = Field(ge=0.0, le=1.0, default=0.85)


class RiskPredictRequest(BaseModel):
    course_id: str | None = None
    students: list[RiskStudentInput] = Field(default_factory=list)


class FeatureContribution(BaseModel):
    feature: str
    label_vi: str
    shap_value: float
    direction: Literal["INCREASE_RISK", "DECREASE_RISK"]


class RiskStudentPrediction(BaseModel):
    student_id: str
    risk_probability: float
    risk_percent: float
    risk_level: Literal["LOW", "MEDIUM", "HIGH"]
    confidence_level: Literal["LOW", "MEDIUM", "HIGH"]
    reasons: list[str]
    top_factors: list[FeatureContribution]


class RiskPredictResponse(BaseModel):
    course_id: str | None = None
    model_version: str
    predictions: list[RiskStudentPrediction]


class FraudRecordInput(BaseModel):
    record_id: str | None = None
    student_id: str
    session_scan_count: int = Field(ge=0, default=10)
    distance_to_session_m: float = Field(ge=0.0, default=0.0)
    distance_to_class_centroid_m: float = Field(ge=0.0, default=0.0)
    has_gps: int = Field(ge=0, le=1, default=1)
    scan_delay_sec: float = Field(ge=0.0, default=30.0)
    delay_zscore_in_session: float = Field(default=0.0)
    used_pin_fallback: int = Field(ge=0, le=1, default=0)
    device_shared_student_count: int = Field(ge=1, default=1)
    student_device_switch_count: int = Field(ge=1, default=1)
    impossible_travel_speed_kmh: float = Field(ge=0.0, default=0.0)
    is_reopened_session: int = Field(ge=0, le=1, default=0)


class FraudPredictRequest(BaseModel):
    session_id: int | None = None
    records: list[FraudRecordInput] = Field(default_factory=list)


class FraudRecordPrediction(BaseModel):
    record_id: str | None = None
    student_id: str
    fraud_score: float
    fraud_percent: float
    fraud_level: Literal["NORMAL", "SUSPICIOUS", "HIGH_RISK"]
    confidence_level: Literal["LOW", "MEDIUM", "HIGH"]
    xgb_probability: float
    iforest_anomaly_score: float
    reasons: list[str]


class FraudPredictResponse(BaseModel):
    session_id: int | None = None
    model_version: str
    predictions: list[FraudRecordPrediction]
