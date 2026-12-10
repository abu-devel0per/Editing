from __future__ import annotations


class ModelError(RuntimeError):
    pass


class LanguageModel:
    """Minimal interface every provider implements."""

    name = "base"

    def __init__(self, cfg: dict):
        self.cfg = cfg

    @classmethod
    def may_cost_money(cls, cfg: dict) -> bool:
        return False

    @property
    def available(self) -> bool:
        return True

    def generate(self, system: str, prompt: str, max_tokens: int = 500, temperature: float = 0.4) -> str:
        raise NotImplementedError

    def classify(self, text: str, labels: list[str], instructions: str = "") -> str | None:
        """Return one of labels, or None if the model can't decide."""
        out = self.generate(
            "You are a strict classifier. Answer with exactly one label from the list and nothing else.",
            f"{instructions}\nLabels: {', '.join(labels)}\n\nText:\n{text[:4000]}\n\nLabel:",
            max_tokens=10,
            temperature=0.0,
        ).strip().lower()
        for label in labels:
            if out.startswith(label.lower()):
                return label
        return None
