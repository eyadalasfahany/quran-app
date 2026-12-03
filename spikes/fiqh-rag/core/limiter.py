"""One rate limiter for every API call; it also counts real requests (cache hits never reach it)."""

from langchain_core.rate_limiters import InMemoryRateLimiter

from core.config import REQUESTS_PER_MINUTE


class CountingLimiter(InMemoryRateLimiter):
    requests = 0

    def acquire(self, *, blocking: bool = True) -> bool:
        CountingLimiter.requests += 1
        return super().acquire(blocking=blocking)


LIMITER = CountingLimiter(requests_per_second=REQUESTS_PER_MINUTE / 60, check_every_n_seconds=0.1, max_bucket_size=1)
