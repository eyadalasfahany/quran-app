"""Seconds and peak memory per phase, and the memory stop: a phase that goes over the limit raises (the run stops and
reports). Peak memory is the process high-water mark (ru_maxrss: kB on Linux, bytes on macOS)."""

import resource
import sys
import time
from collections.abc import Iterator
from contextlib import contextmanager


class MemoryLimitExceeded(RuntimeError):
    pass


class PhaseClock:
    def __init__(self, limit_mb: float) -> None:
        self.limit_mb = limit_mb
        self.phases: list[dict] = []

    @staticmethod
    def peak_mb() -> float:
        peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return peak / 1024 if sys.platform != "darwin" else peak / (1024 * 1024)

    def check(self) -> None:
        if self.peak_mb() > self.limit_mb:
            raise MemoryLimitExceeded(f"peak {self.peak_mb():.0f} MB is over the {self.limit_mb:.0f} MB limit")

    @contextmanager
    def phase(self, name: str) -> Iterator[None]:
        started = time.perf_counter()
        yield
        seconds = time.perf_counter() - started
        self.phases.append({"phase": name, "seconds": round(seconds, 1), "peak_rss_mb": round(self.peak_mb())})
        print(f"[phase] {name}: {seconds:.1f} s, peak RSS {self.peak_mb():.0f} MB", flush=True)
        self.check()
