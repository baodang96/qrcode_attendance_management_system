from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODELS_DIR = ARTIFACTS_DIR / "models"
REPORTS_DIR = ARTIFACTS_DIR / "reports"

SERVICE_VERSION = "1.0.0"

# Risk thresholds
RISK_MEDIUM_THRESHOLD = 0.40
RISK_HIGH_THRESHOLD = 0.70

# Fraud thresholds
FRAUD_SUSPICIOUS_THRESHOLD = 0.40
FRAUD_HIGH_RISK_THRESHOLD = 0.70
