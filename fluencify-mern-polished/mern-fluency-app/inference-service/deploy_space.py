"""Create a Hugging Face Space and upload the inference service to it.

Usage (Windows PowerShell or any terminal):
    pip install huggingface_hub
    set HF_TOKEN=hf_xxx            (PowerShell: $env:HF_TOKEN="hf_xxx")   <- a WRITE token
    python deploy_space.py <hf-username> <path-to-inference-service-folder> [space-name]

Large files (the .pt checkpoint) are handled automatically; no Git LFS needed.
"""
import os, secrets, sys
from huggingface_hub import HfApi

if len(sys.argv) < 3:
    sys.exit(__doc__)
user, folder = sys.argv[1], os.path.abspath(sys.argv[2])
name = sys.argv[3] if len(sys.argv) > 3 else "fluency-inference"
token = os.environ.get("HF_TOKEN")
if not token:
    sys.exit("Set the HF_TOKEN environment variable to a Hugging Face write token first.")
for need in ("Dockerfile", "main.py", "requirements.txt", "SPACE_README.md",
             os.path.join("models", "whisper_ft_head.joblib"),
             os.path.join("data", "whisper_ft_seed0.pt")):
    if not os.path.exists(os.path.join(folder, need)):
        sys.exit(f"Missing {need} in {folder}. Point to the inference-service folder.")

repo_id = f"{user}/{name}"
api = HfApi(token=token)
api.create_repo(repo_id, repo_type="space", space_sdk="docker", exist_ok=True)

# Space settings file must be called README.md
api.upload_file(path_or_fileobj=os.path.join(folder, "SPACE_README.md"),
                path_in_repo="README.md", repo_id=repo_id, repo_type="space")
api.upload_folder(folder_path=folder, repo_id=repo_id, repo_type="space",
                  ignore_patterns=["__pycache__/*", "*.pyc", ".venv/*", ".git/*",
                                   "SPACE_README.md", "sessions.db", "*.env"],
                  commit_message="Inference service")

key = secrets.token_urlsafe(32)
api.add_space_secret(repo_id, "INFERENCE_API_KEY", key)

host = f"https://{user.lower()}-{name.lower()}.hf.space"
print("\nUploaded. The Space is now building (about 10-15 minutes).")
print("Space page:   https://huggingface.co/spaces/" + repo_id)
print("Health check: " + host + "/health")
print("\nOn Render set these two variables, then redeploy:")
print("  INFERENCE_SERVICE_URL = " + host)
print("  INFERENCE_API_KEY     = " + key)
