FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MPLBACKEND=Agg

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY training ./training
COPY app ./app
COPY artifacts ./artifacts

# Verify pre-trained models load cleanly under this container's Python/numpy/sklearn versions;
# if incompatible (e.g. trained on a different Python/OS) or missing, retrain inside the image.
RUN python -c "from app.core.model_registry import model_registry; model_registry.load(); assert model_registry.is_ready" \
    || (echo "Retraining models for container runtime..." && python -m training.run_all \
        && python -c "from app.core.model_registry import model_registry; model_registry.load(); assert model_registry.is_ready")

EXPOSE 8001

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://localhost:8001/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
