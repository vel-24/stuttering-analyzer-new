
"""
FastAPI inference microservice for Fluencify.
"""

import os

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import hmac
import json
import shutil
import tempfile
import uuid
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

import threading

from pipeline_adapter import analyze_audio_file, VALID_MODELS, warm_up


app = FastAPI(title="Fluency Analysis Inference Service")

ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

INFERENCE_API_KEY = os.environ.get("INFERENCE_API_KEY", "")


@app.on_event("startup")
def _warm_models():
    # Background thread: the port opens immediately, and the model loads while it waits.
    def _run():
        try:
            warm_up()
            print("Model warm-up finished.")
        except Exception as exc:
            print(f"Model warm-up skipped: {type(exc).__name__}: {exc}")

    threading.Thread(target=_run, daemon=True).start()


def require_api_key(x_api_key: Optional[str] = Header(default=None)):
    if INFERENCE_API_KEY and not hmac.compare_digest(
        x_api_key or "", INFERENCE_API_KEY
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing API key"
        )


ALLOWED_EXTENSIONS = {".wav", ".mp3", ".m4a", ".webm", ".ogg"}
MAX_UPLOAD_BYTES = 25 * 1024 * 1024


class HealthResponse(BaseModel):
    status: str
    modelsReady: dict


@app.get("/health", response_model=HealthResponse)
def health():
    from pipeline_adapter import VALID_MODELS, _artifacts_present

    return {
        "status": "ok",
        "modelsReady": {
            model: _artifacts_present(model)
            for model in VALID_MODELS
        }
    }


@app.post("/analyze", dependencies=[Depends(require_api_key)])
async def analyze(
    audio: UploadFile = File(...),
    model: str = Form("whisper_ft_head"),
    ft_seed: int = Form(0),
    prior: str = Form("[]")
):
    ext = os.path.splitext(audio.filename or "")[1].lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}"
        )

    if model not in VALID_MODELS:
        raise HTTPException(
            status_code=400,
            detail=f"model must be one of {VALID_MODELS}"
        )

    try:
        prior_list = json.loads(prior)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=400,
            detail="prior must be JSON-encoded"
        )

    if not isinstance(prior_list, list):
        raise HTTPException(
            status_code=400,
            detail="prior must be a JSON list"
        )

    tmp_dir = tempfile.mkdtemp(prefix="fluency_")
    tmp_path = os.path.join(tmp_dir, f"{uuid.uuid4().hex}{ext}")

    try:
        size = 0

        with open(tmp_path, "wb") as out_file:
            while chunk := await audio.read(1024 * 1024):
                size += len(chunk)

                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="File too large (max 25MB)."
                    )

                out_file.write(chunk)

        result = await run_in_threadpool(
            analyze_audio_file,
            tmp_path,
            model,
            ft_seed,
            prior_list
        )

        return result

    except HTTPException:
        raise

    except Exception as exc:
        print(f"Inference error: {type(exc).__name__}: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Inference failed: {exc}"
        ) from exc

    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        await audio.close()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 10000))
    )
