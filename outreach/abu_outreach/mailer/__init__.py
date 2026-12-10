"""Mail transports.

dry_run  writes .eml files to data/outbox and never sends (default)
gmail    Gmail API via OAuth (free; Google's own sending limits apply, roughly 500
         recipients/day on a personal account and 2,000 on Workspace. This system's
         own limits are far lower for deliverability.)
"""
from .base import Inbound, Mailer, SendResult
from .dry_run import DryRunMailer


def build_mailer(cfg: dict, settings) -> Mailer:
    provider = cfg.get("provider", "dry_run")
    if provider == "dry_run":
        return DryRunMailer(settings.data_dir / "outbox")
    if provider == "gmail":
        from .gmail import GmailMailer
        return GmailMailer(cfg, settings.data_dir)
    raise ValueError(f"unknown mailer {provider!r}")


__all__ = ["Mailer", "SendResult", "Inbound", "build_mailer", "DryRunMailer"]
