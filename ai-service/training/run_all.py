"""Run the full offline pipeline: generate datasets -> train both models -> build AI_MODEL_REPORT.md."""

import time
from training.generate_datasets import main as generate_datasets_main
from training.train_risk_model import train_and_evaluate as train_risk
from training.train_fraud_model import train_and_evaluate as train_fraud
from training.build_report import build_report


def main() -> None:
    t0 = time.perf_counter()
    print("=== [1/4] Generating domain-grounded datasets ===")
    generate_datasets_main()

    print("\n=== [2/4] Training & evaluating Exam-Ban Risk model ===")
    train_risk()

    print("\n=== [3/4] Training & evaluating Fraud Detection model ===")
    train_fraud()

    print("\n=== [4/4] Building AI_MODEL_REPORT.md ===")
    build_report()

    print(f"\n=== Pipeline completed in {time.perf_counter() - t0:.2f}s ===")


if __name__ == "__main__":
    main()
