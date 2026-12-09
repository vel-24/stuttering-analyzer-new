
"""
Adapter between FastAPI and the Fluencify inference pipeline.
"""

import random
import threading
import time
from functools import lru_cache

import joblib

from config import MODEL_DIR, DATA_DIR, TYPE_CLASSES
from segmentation import load_and_preprocess, adaptive_segments
from acoustic_features import acoustic_features
from fluency import compute_components, fluency_score, WEIGHTS
from tracker import feedback as compute_feedback
from infer import get_embedder, predict_segments


VALID_MODELS = [
    "whisper_ft_head",
    "fusion_ft",
    "whisper_ft_only",
    "fusion",
    "whisper_only",
    "acoustic_only",
]

INFERENCE_LOCK = threading.Lock()


def _artifacts_present(model_name: str, ft_seed: int = 0) -> bool:
    bundle_path = MODEL_DIR / f"{model_name}.joblib"

    if not bundle_path.exists():
        return False

    if model_name in ("whisper_ft_only", "fusion_ft", "whisper_ft_head"):
        checkpoint_path = DATA_DIR / f"whisper_ft_seed{ft_seed}.pt"

        if not checkpoint_path.exists():
            return False

        try:
            import finetune_whisper
        except ImportError:
            return False

    return True


@lru_cache(maxsize=6)
def _load_bundle(model_name: str):
    return joblib.load(MODEL_DIR / f"{model_name}.joblib")


def warm_up(model_name: str = "whisper_ft_head", ft_seed: int = 0) -> None:
    """Load the default model once at startup so the first request is not slow."""
    if not _artifacts_present(model_name, ft_seed):
        return

    with INFERENCE_LOCK:
        _load_bundle(model_name)
        get_embedder(model_name, ft_seed)


def analyze_audio_file(
    file_path: str,
    model_name: str = "whisper_ft_head",
    ft_seed: int = 0,
    prior: list | None = None,
) -> dict:

    if model_name not in VALID_MODELS:
        raise ValueError(
            f"Unknown model '{model_name}'. Expected one of {VALID_MODELS}"
        )

    if not _artifacts_present(model_name, ft_seed):
        return _stub_result(
            model_name,
            reason="required model artifacts not found on disk"
        )

    with INFERENCE_LOCK:
        bundle = _load_bundle(model_name)

        y = load_and_preprocess(file_path)
        segs = adaptive_segments(y)

        if not segs:
            raise ValueError("No speech detected in the uploaded audio.")

        embedder = (
            None
            if model_name == "acoustic_only"
            else get_embedder(model_name, ft_seed)
        )

        results = predict_segments(
            segs,
            bundle,
            model_name,
            embedder,
            ft_seed
        )

        components = compute_components(results)
        score = fluency_score(components)

        counts = {
            label: sum(r["label"] == label for r in results)
            for label in ["Fluent"] + bundle["type_classes"]
        }

        duration = len(y) / 16000

        msgs = compute_feedback(
            user="_unused_",
            components=components,
            score=score,
            prior=prior or []
        )

        dominant = max(
            (
                label
                for label in counts
                if label != "Fluent" and counts[label] > 0
            ),
            key=lambda label: counts[label],
            default="none",
        )

        return {
            "fluencyScore": score,
            "scoreBreakdown": components,
            "segments": results,
            "summary": {
                "totalSegments": len(results),
                "durationSec": round(duration, 2),
                "dominantIssue": dominant,
                "counts": counts,
            },
            "feedback": msgs,
            "modelUsed": model_name,
            "stub": False,
        }


def _stub_result(
    model_name: str = "whisper_ft_head",
    reason: str = ""
) -> dict:

    time.sleep(0.3)

    classes = ["Fluent"] + TYPE_CLASSES
    n_segments = random.randint(4, 8)

    segments = []
    t = 0.0

    for i in range(n_segments):
        dur = round(random.uniform(1.5, 3.0), 2)
        label = random.choice(classes)

        segments.append({
            "start": round(t, 2),
            "end": round(t + dur, 2),
            "label": label,
            "p_disfluent": round(random.uniform(0.05, 0.95), 3),
            "speech_rate": round(random.uniform(2.0, 5.0), 2),
            "pause_cv": round(random.uniform(0.1, 1.2), 2),
        })

        t += dur

    components = {
        key: round(random.uniform(0.4, 0.95), 2)
        for key in WEIGHTS
    }

    score = fluency_score(components)

    counts = {
        label: sum(s["label"] == label for s in segments)
        for label in classes
    }

    dominant = max(
        (
            label
            for label in counts
            if label != "Fluent" and counts[label] > 0
        ),
        key=lambda label: counts[label],
        default="none",
    )

    return {
        "fluencyScore": score,
        "scoreBreakdown": components,
        "segments": segments,
        "summary": {
            "totalSegments": n_segments,
            "durationSec": round(t, 2),
            "dominantIssue": dominant,
            "counts": counts,
        },
        "feedback": [
            f"[STUB DATA — {reason}] "
            f"Required model artifacts for {model_name} are missing."
        ],
        "modelUsed": model_name,
        "stub": True,
    }
