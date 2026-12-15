"""
Domain-grounded synthetic dataset generator for IUH QR Attendance AI Service.

Generates two realistic, reproducible datasets (random_state=42):
1. Early Exam-Ban Risk Dataset (based on IUH 15-session credit regulation: >=20% unexcused/total absence = exam ban).
2. Attendance Fraud / Anomaly Detection Dataset (based on real QR/PIN/GPS/Device anti-cheat scenarios).
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd

from training.features import RISK_FEATURES, FRAUD_FEATURES

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"
DATASETS_DIR = ARTIFACTS_DIR / "datasets"


def generate_risk_dataset(n_students: int = 1200, seed: int = 42) -> tuple[pd.DataFrame, dict]:
    """
    Simulate 1,200 student-course trajectories of 15 sessions each under IUH academic rules.
    Snapshots are taken at early-to-mid progress checkpoints (sessions 3..10) so the model
    learns to predict final exam-ban outcome (final_absences >= 4 out of 15) BEFORE it happens.
    """
    rng = np.random.default_rng(seed)
    total_sessions = 15
    ban_threshold = 4  # >= 20% of 15 sessions => >= 3 (warning), >= 4 (eligible for ban per IUH)

    # 5 realistic student behavioral archetypes with stochastic noise
    archetypes = [
        ("diligent", 0.45),        # Chuyên cần tốt
        ("occasional_late", 0.20), # Hay đi trễ nhưng ít vắng
        ("busy_scattered", 0.15),  # Vắng rải rác do bận việc/sức khỏe
        ("midterm_drop", 0.12),    # Đầu kỳ ổn, giữa kỳ tụt dốc
        ("chronic_absent", 0.08),  # Bỏ học / vắng nhiều từ sớm
    ]
    names = [a[0] for a in archetypes]
    probs = [a[1] for a in archetypes]

    rows = []
    archetype_counts = {name: 0 for name in names}

    for student_idx in range(n_students):
        student_id = f"SV_{student_idx:05d}"
        arch = rng.choice(names, p=probs)
        archetype_counts[arch] += 1

        early_morning_ratio = float(rng.choice([0.0, 0.25, 0.5, 0.75, 1.0], p=[0.35, 0.15, 0.2, 0.1, 0.2]))
        class_avg_att = float(np.clip(rng.normal(0.84, 0.07), 0.62, 0.97))

        if arch == "diligent":
            base_abs_prob = rng.uniform(0.02, 0.09)
            late_prob = rng.uniform(0.03, 0.12)
            past_att = rng.uniform(0.85, 0.99)
            base_delay = rng.uniform(15, 65)
        elif arch == "occasional_late":
            base_abs_prob = rng.uniform(0.07, 0.16)
            late_prob = rng.uniform(0.22, 0.48)
            past_att = rng.uniform(0.76, 0.92)
            base_delay = rng.uniform(80, 210)
        elif arch == "busy_scattered":
            base_abs_prob = rng.uniform(0.16, 0.28)
            late_prob = rng.uniform(0.12, 0.30)
            past_att = rng.uniform(0.70, 0.88)
            base_delay = rng.uniform(50, 160)
        elif arch == "midterm_drop":
            base_abs_prob = rng.uniform(0.08, 0.16)
            late_prob = rng.uniform(0.15, 0.35)
            past_att = rng.uniform(0.66, 0.85)
            base_delay = rng.uniform(60, 175)
        else:  # chronic_absent
            base_abs_prob = rng.uniform(0.32, 0.58)
            late_prob = rng.uniform(0.25, 0.55)
            past_att = rng.uniform(0.45, 0.75)
            base_delay = rng.uniform(110, 280)

        # Morning classes slightly increase absence probability
        morning_effect = 0.05 * early_morning_ratio
        # Random external shock (illness, family event) adds realistic unpredictability
        shock_session = rng.integers(5, 13) if rng.random() < 0.14 else -1

        statuses = []  # 0=VERIFIED, 1=EXCUSED, 2=ABSENT
        lates = []
        delays = []

        prev_absent = False
        for s in range(1, total_sessions + 1):
            p_abs = base_abs_prob + morning_effect
            if arch == "midterm_drop" and s >= 5:
                p_abs += 0.22 + 0.03 * (s - 5)
            if prev_absent:
                p_abs += 0.10  # inertia: missing one class raises chance of missing next
            if shock_session != -1 and shock_session <= s <= shock_session + 1:
                p_abs += 0.45

            p_abs = float(np.clip(p_abs, 0.01, 0.90))
            if rng.random() < p_abs:
                # 22% of absences are excused, 78% unexcused
                if rng.random() < 0.22:
                    statuses.append(1)
                else:
                    statuses.append(2)
                lates.append(0)
                delays.append(np.nan)
                prev_absent = True
            else:
                statuses.append(0)
                is_late = 1 if rng.random() < np.clip(late_prob + (0.08 if early_morning_ratio > 0.5 else 0.0), 0.02, 0.85) else 0
                lates.append(is_late)
                delay = float(np.clip(rng.normal(base_delay + (120 if is_late else 0), 35), 5, 600))
                delays.append(delay)
                prev_absent = False

        # Final label under IUH regulation: total absences (unexcused + excused counts toward 20% ban rule,
        # or unexcused >= 4; here we follow README: missedSessions >= 4 out of 15 => safetyRate < 80%)
        final_total_absences = sum(1 for st in statuses if st in (1, 2))
        label_exam_banned = 1 if final_total_absences >= ban_threshold else 0

        # Sample 5 checkpoints per student between session 3 and session 10 (early warning window)
        checkpoints = sorted(rng.choice(np.arange(3, 11), size=5, replace=False))
        for cp in checkpoints:
            cp = int(cp)
            sub_st = statuses[:cp]
            sub_late = lates[:cp]
            sub_delays = [d for d in delays[:cp] if not np.isnan(d)]

            unexcused = sum(1 for x in sub_st if x == 2)
            excused = sum(1 for x in sub_st if x == 1)
            total_abs = unexcused + excused
            present = cp - total_abs

            # Longest consecutive absence streak
            max_streak = 0
            cur_streak = 0
            for x in sub_st:
                if x in (1, 2):
                    cur_streak += 1
                    max_streak = max(max_streak, cur_streak)
                else:
                    cur_streak = 0

            recent_window = sub_st[-3:]
            recent_abs_rate = sum(1 for x in recent_window if x in (1, 2)) / len(recent_window)
            early_window = sub_st[:min(3, cp)]
            early_abs_rate = sum(1 for x in early_window if x in (1, 2)) / len(early_window)

            rows.append({
                "student_id": student_id,
                "archetype": arch,
                "sessions_held": cp,
                "progress_ratio": round(cp / total_sessions, 4),
                "absence_rate": round(unexcused / cp, 4),
                "excused_rate": round(excused / cp, 4),
                "max_absence_streak": max_streak,
                "recent_absence_rate": round(recent_abs_rate, 4),
                "attendance_trend": round(recent_abs_rate - early_abs_rate, 4),
                "late_reopen_ratio": round(sum(sub_late) / max(present, 1), 4),
                "avg_scan_delay_sec": round(float(np.mean(sub_delays)) if sub_delays else 180.0, 2),
                "early_morning_ratio": round(early_morning_ratio, 4),
                "remaining_allowed_absences": max(-5, (ban_threshold - 1) - total_abs),
                "past_avg_attendance_rate": round(float(past_att), 4),
                "class_avg_attendance_rate": round(class_avg_att, 4),
                "label_exam_banned": label_exam_banned,
            })

    df = pd.DataFrame(rows)
    meta = {
        "n_students": n_students,
        "n_samples": len(df),
        "positive_rate": round(float(df["label_exam_banned"].mean()), 4),
        "archetype_counts": archetype_counts,
        "features": RISK_FEATURES,
    }
    return df, meta


def generate_fraud_dataset(n_samples: int = 10000, fraud_ratio: float = 0.09, seed: int = 42) -> tuple[pd.DataFrame, dict]:
    """
    Simulate 10,000 QR/PIN attendance scan events with ~9% realistic fraud cases across 4 cheat scenarios:
    1. fake_gps_off_cluster: spoofed GPS coordinates deviating from classroom cluster centroid
    2. shared_device_proxy: 1 phone scanning for multiple students in the same week
    3. pin_chat_sharing: remote student entering 6-digit PIN shared via chat (no/far GPS + late z-score + device switch)
    4. impossible_travel: scanning from two distant locations within short time window
    """
    rng = np.random.default_rng(seed + 100)
    n_fraud = int(n_samples * fraud_ratio)
    n_normal = n_samples - n_fraud

    rows = []
    scenario_counts = {
        "normal": n_normal,
        "fake_gps_off_cluster": 0,
        "shared_device_proxy": 0,
        "pin_chat_sharing": 0,
        "impossible_travel": 0,
    }

    # Generate legitimate scans (including realistic indoor GPS drift, occasional PIN fallback, occasional late scan)
    for i in range(n_normal):
        has_gps = 1 if rng.random() < 0.90 else 0
        if has_gps:
            # 6% of legitimate scans suffer indoor GPS multipath drift (50-120m)
            if rng.random() < 0.06:
                dist_session = float(np.clip(rng.normal(72.0, 22.0), 30.0, 145.0))
                dist_centroid = float(np.clip(rng.normal(68.0, 24.0), 25.0, 150.0))
            else:
                dist_session = float(np.clip(rng.gamma(shape=2.2, scale=10.0), 1.0, 75.0))
                dist_centroid = float(np.clip(rng.gamma(shape=2.0, scale=7.5), 0.5, 58.0))
        else:
            dist_session = 0.0
            dist_centroid = 0.0

        is_reopened = 1 if rng.random() < 0.12 else 0
        scan_delay = float(np.clip(rng.gamma(shape=2.5, scale=32.0) + (220 if is_reopened else 0), 3.0, 900.0))
        delay_z = float(np.clip(rng.normal(0.0, 0.95), -2.5, 3.6))
        used_pin = 1 if rng.random() < 0.12 else 0
        shared_dev = int(rng.choice([1, 2, 3], p=[0.91, 0.075, 0.015]))  # occasional borrowed phone
        dev_switch = int(rng.choice([1, 2, 3], p=[0.78, 0.17, 0.05]))
        travel_speed = float(np.clip(rng.exponential(scale=7.0), 0.0, 75.0))

        rows.append({
            "record_id": f"REC_{i:06d}",
            "student_id": f"SV_{rng.integers(0, 1500):05d}",
            "scenario": "normal",
            "distance_to_session_m": round(dist_session, 2),
            "distance_to_class_centroid_m": round(dist_centroid, 2),
            "has_gps": has_gps,
            "scan_delay_sec": round(scan_delay, 2),
            "delay_zscore_in_session": round(delay_z, 3),
            "used_pin_fallback": used_pin,
            "device_shared_student_count": shared_dev,
            "student_device_switch_count": dev_switch,
            "impossible_travel_speed_kmh": round(travel_speed, 2),
            "is_reopened_session": is_reopened,
            "label_fraud": 0,
        })

    # Generate fraudulent scans across 4 scenarios (with realistic overlap/noise)
    fraud_types = ["fake_gps_off_cluster", "shared_device_proxy", "pin_chat_sharing", "impossible_travel"]
    fraud_probs = [0.28, 0.28, 0.28, 0.16]

    for j in range(n_fraud):
        ftype = str(rng.choice(fraud_types, p=fraud_probs))
        scenario_counts[ftype] += 1

        if ftype == "fake_gps_off_cluster":
            has_gps = 1
            dist_session = float(np.clip(rng.normal(95.0, 38.0), 32.0, 450.0))
            dist_centroid = float(np.clip(rng.normal(110.0, 42.0), 42.0, 500.0))
            scan_delay = float(np.clip(rng.normal(185.0, 80.0), 15.0, 850.0))
            delay_z = float(np.clip(rng.normal(1.3, 0.9), -1.0, 4.5))
            used_pin = 1 if rng.random() < 0.35 else 0
            shared_dev = int(rng.choice([1, 2], p=[0.78, 0.22]))
            dev_switch = int(rng.choice([1, 2, 3], p=[0.65, 0.25, 0.10]))
            travel_speed = float(np.clip(rng.normal(25.0, 18.0), 0.0, 120.0))
            is_reopened = 1 if rng.random() < 0.25 else 0

        elif ftype == "shared_device_proxy":
            has_gps = 1 if rng.random() < 0.85 else 0
            dist_session = float(np.clip(rng.gamma(2.2, 10.0), 2.0, 75.0)) if has_gps else 0.0
            dist_centroid = float(np.clip(rng.gamma(2.0, 7.0), 1.0, 55.0)) if has_gps else 0.0
            scan_delay = float(np.clip(rng.normal(150.0, 75.0), 10.0, 700.0))
            delay_z = float(np.clip(rng.normal(0.9, 0.85), -1.0, 4.0))
            used_pin = 1 if rng.random() < 0.40 else 0
            shared_dev = int(rng.choice([2, 3, 4, 5], p=[0.22, 0.38, 0.25, 0.15]))
            dev_switch = int(rng.choice([2, 3, 4], p=[0.45, 0.38, 0.17]))
            travel_speed = float(np.clip(rng.exponential(8.0), 0.0, 60.0))
            is_reopened = 1 if rng.random() < 0.22 else 0

        elif ftype == "pin_chat_sharing":
            has_gps = 1 if rng.random() < 0.35 else 0
            dist_session = float(np.clip(rng.normal(82.0, 35.0), 25.0, 320.0)) if has_gps else 0.0
            dist_centroid = float(np.clip(rng.normal(92.0, 38.0), 30.0, 350.0)) if has_gps else 0.0
            scan_delay = float(np.clip(rng.normal(285.0, 95.0), 60.0, 900.0))
            delay_z = float(np.clip(rng.normal(2.1, 0.85), 0.2, 5.0))
            used_pin = 1 if rng.random() < 0.88 else 0
            shared_dev = int(rng.choice([1, 2, 3], p=[0.55, 0.30, 0.15]))
            dev_switch = int(rng.choice([1, 2, 3], p=[0.40, 0.40, 0.20]))
            travel_speed = float(np.clip(rng.normal(18.0, 14.0), 0.0, 95.0))
            is_reopened = 1 if rng.random() < 0.45 else 0

        else:  # impossible_travel
            has_gps = 1
            dist_session = float(np.clip(rng.normal(65.0, 35.0), 8.0, 300.0))
            dist_centroid = float(np.clip(rng.normal(72.0, 38.0), 12.0, 320.0))
            scan_delay = float(np.clip(rng.normal(160.0, 80.0), 10.0, 750.0))
            delay_z = float(np.clip(rng.normal(1.0, 1.0), -1.5, 4.5))
            used_pin = 1 if rng.random() < 0.40 else 0
            shared_dev = int(rng.choice([1, 2, 3], p=[0.60, 0.28, 0.12]))
            dev_switch = int(rng.choice([1, 2, 3], p=[0.50, 0.35, 0.15]))
            travel_speed = float(np.clip(rng.normal(145.0, 55.0), 62.0, 450.0))
            is_reopened = 1 if rng.random() < 0.20 else 0

        rows.append({
            "record_id": f"REC_{n_normal + j:06d}",
            "student_id": f"SV_{rng.integers(0, 1500):05d}",
            "scenario": ftype,
            "distance_to_session_m": round(dist_session, 2),
            "distance_to_class_centroid_m": round(dist_centroid, 2),
            "has_gps": has_gps,
            "scan_delay_sec": round(scan_delay, 2),
            "delay_zscore_in_session": round(delay_z, 3),
            "used_pin_fallback": used_pin,
            "device_shared_student_count": shared_dev,
            "student_device_switch_count": dev_switch,
            "impossible_travel_speed_kmh": round(travel_speed, 2),
            "is_reopened_session": is_reopened,
            "label_fraud": 1,
        })

    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    meta = {
        "n_samples": len(df),
        "fraud_rate": round(float(df["label_fraud"].mean()), 4),
        "scenario_counts": scenario_counts,
        "features": FRAUD_FEATURES,
    }
    return df, meta


def main() -> None:
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    risk_df, risk_meta = generate_risk_dataset()
    fraud_df, fraud_meta = generate_fraud_dataset()

    risk_df.to_csv(DATASETS_DIR / "risk_dataset.csv", index=False)
    fraud_df.to_csv(DATASETS_DIR / "fraud_dataset.csv", index=False)

    with open(DATASETS_DIR / "dataset_metadata.json", "w", encoding="utf-8") as f:
        json.dump({"risk": risk_meta, "fraud": fraud_meta}, f, indent=2, ensure_ascii=False)

    print(f"[Datasets] Risk: {len(risk_df)} rows (pos={risk_meta['positive_rate']:.2%})")
    print(f"[Datasets] Fraud: {len(fraud_df)} rows (fraud={fraud_meta['fraud_rate']:.2%})")


if __name__ == "__main__":
    main()
