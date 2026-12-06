"""One rate limiter per API provider; each counts its real requests (cache hits never reach it).

`CountingLimiter.requests` is a class attribute, so it counts the requests of every provider together."""

from langchain_core.rate_limiters import InMemoryRateLimiter

from core.config import DEEPINFRA_REQUESTS_PER_MINUTE, REQUESTS_PER_MINUTE


class CountingLimiter(InMemoryRateLimiter):
    requests = 0

    def acquire(self, *, blocking: bool = True) -> bool:
        CountingLimiter.requests += 1
        return super().acquire(blocking=blocking)


def _limiter(per_minute: int) -> CountingLimiter:
    return CountingLimiter(requests_per_second=per_minute / 60, check_every_n_seconds=0.1, max_bucket_size=1)


LIMITER = _limiter(REQUESTS_PER_MINUTE)  # NVIDIA
DEEPINFRA_LIMITER = _limiter(DEEPINFRA_REQUESTS_PER_MINUTE)  # DeepInfra: its own budget, never shared with NVIDIA's
