from __future__ import annotations

import os
from urllib.parse import urlparse

import requests

from .base import LanguageModel, ModelError

LOCAL_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1", "host.docker.internal"}


class TemplateModel(LanguageModel):
    """No model. Composer and classifier fall back to templates and rules."""

    name = "template"

    @property
    def available(self) -> bool:
        return False

    def generate(self, system, prompt, max_tokens=500, temperature=0.4):
        raise ModelError("template provider does not generate text")

    def classify(self, text, labels, instructions=""):
        return None


class OllamaModel(LanguageModel):
    name = "ollama"

    def __init__(self, cfg):
        super().__init__(cfg)
        self.base = cfg.get("base_url", "http://localhost:11434").rstrip("/")
        self.model = cfg.get("model", "llama3.1:8b")
        self.timeout = cfg.get("timeout", 120)

    @property
    def available(self) -> bool:
        try:
            return requests.get(f"{self.base}/api/tags", timeout=3).ok
        except requests.RequestException:
            return False

    def generate(self, system, prompt, max_tokens=500, temperature=0.4):
        try:
            r = requests.post(
                f"{self.base}/api/chat",
                json={
                    "model": self.model,
                    "stream": False,
                    "messages": [{"role": "system", "content": system},
                                 {"role": "user", "content": prompt}],
                    "options": {"num_predict": max_tokens, "temperature": temperature},
                },
                timeout=self.timeout,
            )
            r.raise_for_status()
            return r.json()["message"]["content"]
        except (requests.RequestException, KeyError, ValueError) as e:
            raise ModelError(f"ollama: {e}") from e


class OpenAICompatibleModel(LanguageModel):
    name = "openai_compatible"

    def __init__(self, cfg):
        super().__init__(cfg)
        self.base = cfg.get("base_url", "http://localhost:1234/v1").rstrip("/")
        self.model = cfg.get("model", "local-model")
        self.api_key = os.environ.get(cfg.get("api_key_env", ""), "") or "not-needed"
        self.timeout = cfg.get("timeout", 120)

    @classmethod
    def may_cost_money(cls, cfg):
        host = urlparse(cfg.get("base_url", "http://localhost:1234/v1")).hostname or ""
        return host not in LOCAL_HOSTS

    def generate(self, system, prompt, max_tokens=500, temperature=0.4):
        try:
            r = requests.post(
                f"{self.base}/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self.model,
                    "messages": [{"role": "system", "content": system},
                                 {"role": "user", "content": prompt}],
                    "max_tokens": max_tokens,
                    "temperature": temperature,
                },
                timeout=self.timeout,
            )
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
        except (requests.RequestException, KeyError, IndexError, ValueError) as e:
            raise ModelError(f"openai_compatible: {e}") from e


class HuggingFaceModel(OpenAICompatibleModel):
    """Hugging Face Inference Providers (OpenAI-compatible router)."""

    name = "huggingface"

    def __init__(self, cfg):
        cfg = {"base_url": "https://router.huggingface.co/v1", "api_key_env": "HF_TOKEN", **cfg}
        super().__init__(cfg)

    @classmethod
    def may_cost_money(cls, cfg):
        return True
