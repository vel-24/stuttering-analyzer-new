
import gc
import numpy as np
import torch
from transformers import WhisperFeatureExtractor
from config import SR, WHISPER_NAME, DATA_DIR
from finetune_whisper import WhisperFT, N_SAMPLES


class WhisperFTEmbedder:
    def __init__(self, seed: int = 0, device: str | None = None, unfreeze: int = 2, tag: str = ""):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")

        if self.device == "cpu":
            torch.set_num_threads(1)

        suffix = f"_{tag}" if tag else ""
        ckpt = DATA_DIR / f"whisper_ft_seed{seed}{suffix}.pt"

        if not ckpt.exists():
            hint = f" --tag {tag}" if tag else ""
            raise FileNotFoundError(
                f"{ckpt} not found. Run: python finetune_whisper.py --seed {seed}{hint}"
            )

        self.model = WhisperFT(WHISPER_NAME, n_unfreeze=unfreeze)

        try:
            state = torch.load(ckpt, map_location="cpu", weights_only=True)
        except TypeError:
            state = torch.load(ckpt, map_location="cpu")

        self.model.load_state_dict(state, strict=True)
        del state
        gc.collect()

        self.model.to(self.device)
        self.model.eval()

        self.fe = WhisperFeatureExtractor.from_pretrained(WHISPER_NAME)

    def _mels(self, waves: list[np.ndarray]):
        clipped = [
            np.asarray(w, dtype=np.float32)[:N_SAMPLES]
            for w in waves
        ]

        features = self.fe(
            clipped,
            sampling_rate=SR,
            return_tensors="pt",
            padding="max_length",
            max_length=N_SAMPLES
        ).input_features

        return features.to(self.device)

    @torch.inference_mode()
    def embed(self, waves: list[np.ndarray]) -> np.ndarray:
        _, embeddings = self.model(self._mels(waves))
        return embeddings.cpu().numpy()

    @torch.inference_mode()
    def predict_head(self, waves: list[np.ndarray]):
        output, _ = self.model(self._mels(waves))

        p_bin = torch.sigmoid(output[:, 0]).cpu().numpy()
        type_logits = output[:, 1:].cpu().numpy()

        return p_bin, type_logits
