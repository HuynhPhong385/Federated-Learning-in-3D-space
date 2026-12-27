
from __future__ import annotations

import random
import time


class TelemetryCollector:

    def __init__(
        self,
        node_id: int,
        base_latency_ms: float | None = None,
        base_bandwidth_mbps: float | None = None,
    ) -> None:
        self.node_id = int(node_id)
        self._rng = random.Random(self.node_id + 1000)
        self.base_latency_ms = (
            base_latency_ms
            if base_latency_ms is not None
            else self._rng.uniform(15.0, 90.0)
        )
        self.base_bandwidth_mbps = (
            base_bandwidth_mbps
            if base_bandwidth_mbps is not None
            else self._rng.uniform(15.0, 120.0)
        )
        self._t0: float | None = None

        try:
            import psutil

            self._psutil = psutil
            self._proc = psutil.Process()
            self._cpu_count = max(1, psutil.cpu_count(logical=True) or 1)
            self._proc.cpu_percent(interval=None)
        except ImportError:
            self._psutil = None
            self._proc = None
            self._cpu_count = 1

    def start_step(self) -> None:
        self._t0 = time.perf_counter()
        if self._proc is not None:
            self._proc.cpu_percent(interval=None)

    def collect(self, *, phase: str = "train") -> dict[str, float]:
        duration_ms = (
            (time.perf_counter() - self._t0) * 1000.0
            if self._t0 is not None
            else 0.0
        )

        if self._psutil is not None and self._proc is not None:
            cpu_percent = self._proc.cpu_percent(interval=None) / self._cpu_count
            ram_percent = self._psutil.virtual_memory().percent
        else:
            cpu_percent = (
                self._rng.uniform(25.0, 80.0)
                if phase == "train"
                else self._rng.uniform(10.0, 35.0)
            )
            ram_percent = self._rng.uniform(30.0, 70.0)

        latency_ms = max(1.0, self.base_latency_ms + self._rng.uniform(-8.0, 12.0))
        bandwidth_mbps = max(
            1.0, self.base_bandwidth_mbps + self._rng.uniform(-10.0, 10.0)
        )

        return {
            "cpu_percent": round(min(100.0, max(0.0, float(cpu_percent))), 1),
            "ram_percent": round(min(100.0, max(0.0, float(ram_percent))), 1),
            "network_latency_ms": round(float(latency_ms), 1),
            "bandwidth_mbps": round(float(bandwidth_mbps), 1),
            "step_duration_ms": round(float(duration_ms), 1),
        }