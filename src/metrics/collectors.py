from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

from prometheus_client.core import GaugeMetricFamily
from prometheus_client.registry import Collector, CollectorRegistry

from database import DB_MAX_OVERFLOW, get_engine

CGROUP_ROOT = Path("/sys/fs/cgroup")
CGROUP_UNLIMITED = "max"
CGROUP_CURRENT_PATHS = (
    "memory.current",
    "memory/memory.usage_in_bytes",
)
CGROUP_PEAK_PATHS = (
    "memory.peak",
    "memory/memory.max_usage_in_bytes",
)
CGROUP_LIMIT_PATHS = (
    "memory.max",
    "memory/memory.limit_in_bytes",
)
CGROUP_CURRENT_METRIC = "container_memory_current_bytes"
CGROUP_PEAK_METRIC = "container_memory_peak_bytes"
CGROUP_LIMIT_METRIC = "container_memory_limit_bytes"
CGROUP_PEAK_AVAILABLE_METRIC = "container_cgroup_peak_available"
CGROUP_CURRENT_DESCRIPTION = "Container memory usage reported by cgroup in bytes"
CGROUP_PEAK_DESCRIPTION = "Container memory high water mark reported by cgroup in bytes"
CGROUP_LIMIT_DESCRIPTION = "Container memory limit reported by cgroup in bytes"
CGROUP_PEAK_AVAILABLE_DESCRIPTION = (
    "Whether container cgroup memory peak reporting is available"
)
DB_POOL_METRIC = "db_pool_connections"
DB_POOL_DESCRIPTION = "Database connection pool state"
DB_POOL_STATES = ("checked_out", "idle", "overflow", "pool_size", "pool_limit")


def _read_cgroup_value(root: Path, candidates: tuple[str, ...]) -> int | None:
    for relative_path in candidates:
        try:
            raw_value = (root / relative_path).read_text(encoding="utf-8").strip()
        except OSError:
            continue
        if raw_value == CGROUP_UNLIMITED:
            return None
        try:
            return int(raw_value)
        except ValueError:
            continue
    return None


class CgroupMemoryCollector(Collector):
    def __init__(
        self,
        registry: CollectorRegistry,
        root: Path = CGROUP_ROOT,
    ) -> None:
        self._root = root
        registry.register(self)

    def collect(self) -> Iterator[GaugeMetricFamily]:
        peak_value = _read_cgroup_value(self._root, CGROUP_PEAK_PATHS)
        availability = GaugeMetricFamily(
            CGROUP_PEAK_AVAILABLE_METRIC,
            CGROUP_PEAK_AVAILABLE_DESCRIPTION,
        )
        availability.add_metric([], 1 if peak_value is not None else 0)
        yield availability

        metrics = (
            (
                CGROUP_CURRENT_METRIC,
                CGROUP_CURRENT_DESCRIPTION,
                _read_cgroup_value(self._root, CGROUP_CURRENT_PATHS),
            ),
            (
                CGROUP_PEAK_METRIC,
                CGROUP_PEAK_DESCRIPTION,
                peak_value,
            ),
            (
                CGROUP_LIMIT_METRIC,
                CGROUP_LIMIT_DESCRIPTION,
                _read_cgroup_value(self._root, CGROUP_LIMIT_PATHS),
            ),
        )
        for metric_name, documentation, value in metrics:
            if value is None:
                continue
            metric = GaugeMetricFamily(metric_name, documentation)
            metric.add_metric([], value)
            yield metric


def get_cached_database_pool() -> Any | None:
    if get_engine.cache_info().currsize == 0:
        return None
    return get_engine().pool


class DatabasePoolCollector(Collector):
    def __init__(
        self,
        registry: CollectorRegistry,
        pool_provider: Callable[[], Any | None] = get_cached_database_pool,
        max_overflow: int = DB_MAX_OVERFLOW,
    ) -> None:
        self._pool_provider = pool_provider
        self._max_overflow = max_overflow
        registry.register(self)

    def collect(self) -> Iterator[GaugeMetricFamily]:
        pool = self._pool_provider()
        if pool is None:
            return

        pool_size = pool.size()
        values = (
            pool.checkedout(),
            pool.checkedin(),
            pool.overflow(),
            pool_size,
            pool_size + self._max_overflow,
        )
        metric = GaugeMetricFamily(
            DB_POOL_METRIC,
            DB_POOL_DESCRIPTION,
            labels=["state"],
        )
        for state, value in zip(DB_POOL_STATES, values, strict=True):
            metric.add_metric([state], value)
        yield metric
