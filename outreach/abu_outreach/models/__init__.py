"""Model abstraction: swap the language model in settings.toml without touching code.

Providers
  template          no model at all; deterministic templates (free, always available)
  ollama            local inference through Ollama (free)
  openai_compatible any server speaking the OpenAI chat API: LM Studio, llama.cpp
                    server, vLLM, LocalAI (free when local; PAID if pointed at a
                    hosted API, which is why `paid = true` must be set to use one)
  huggingface       Hugging Face Inference Providers router (small free monthly
                    credit, then PAID; requires `paid = true` acknowledgement)
"""
from __future__ import annotations

from .base import LanguageModel, ModelError
from .providers import HuggingFaceModel, OllamaModel, OpenAICompatibleModel, TemplateModel

PROVIDERS = {
    "template": TemplateModel,
    "ollama": OllamaModel,
    "openai_compatible": OpenAICompatibleModel,
    "huggingface": HuggingFaceModel,
}


def build_model(cfg: dict) -> LanguageModel:
    name = cfg.get("provider", "template")
    if name not in PROVIDERS:
        raise ModelError(f"unknown model provider {name!r}; choose from {sorted(PROVIDERS)}")
    cls = PROVIDERS[name]
    if cls.may_cost_money(cfg) and not cfg.get("paid", False):
        raise ModelError(
            f"provider {name!r} with this configuration can incur charges. "
            "Set `paid = true` under [model] to acknowledge that, or use ollama/template."
        )
    return cls(cfg)


__all__ = ["LanguageModel", "ModelError", "build_model", "PROVIDERS"]
