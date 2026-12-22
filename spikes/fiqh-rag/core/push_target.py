"""Where a finished fiqh run's push goes: the asker's Expo push token and locale (ADR 0132). Kept with the run only; the
token is never shown in a repr or a log line."""

import re
from dataclasses import dataclass, field

TOKEN = re.compile(r"ExponentPushToken\[[A-Za-z0-9_-]{1,200}\]")
LOCALES = ("ar", "en")


@dataclass(frozen=True)
class PushTarget:
    token: str = field(repr=False)
    locale: str

    @staticmethod
    def parse(token, locale) -> "PushTarget | None":
        if not isinstance(token, str) or TOKEN.fullmatch(token) is None or locale not in LOCALES:
            return None
        return PushTarget(token, locale)
