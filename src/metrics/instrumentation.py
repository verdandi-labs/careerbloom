import logging
import os
import secrets
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request, Response, status
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    CollectorRegistry,
    Gauge,
    generate_latest,
)
from prometheus_client.gc_collector import GCCollector
from prometheus_client.platform_collector import PlatformCollector
from prometheus_client.process_collector import ProcessCollector
from prometheus_fastapi_instrumentator import Instrumentator

from metrics.collectors import (
    CGROUP_ROOT,
    CgroupMemoryCollector,
    DatabasePoolCollector,
    get_cached_database_pool,
)
from metrics.middleware import (
    INPROGRESS_DESCRIPTION,
    INPROGRESS_METRIC,
    InFlightRequestsMiddleware,
)

METRICS_ENDPOINT = "/metrics"
METRICS_HANDLER_PATTERN = r"^/metrics$"
CACHE_CONTROL_HEADER = "Cache-Control"
CACHE_CONTROL_NO_STORE = "no-store"
AUTHORIZATION_HEADER = "Authorization"
WWW_AUTHENTICATE_HEADER = "WWW-Authenticate"
BEARER_SCHEME = "Bearer"
BUILD_INFO_METRIC = "app_build_info"
BUILD_INFO_DESCRIPTION = "Application build information"
HTTP_LATENCY_BUCKETS = (
    0.005,
    0.01,
    0.025,
    0.05,
    0.1,
    0.25,
    0.5,
    1.0,
    2.5,
    5.0,
    10.0,
    30.0,
    60.0,
    120.0,
    300.0,
)
WORKER_ENV_VARS = ("WEB_CONCURRENCY", "UVICORN_WORKERS")
MULTIPROCESS_ENV = "PROMETHEUS_MULTIPROC_DIR"
WORKERS_ARG = "--workers"
WORKERS_ARG_PREFIX = "--workers="
logger = logging.getLogger("startup")


def _token_matches(credentials: str, token: str) -> bool:
    return secrets.compare_digest(
        credentials.encode("utf-8"),
        token.encode("utf-8"),
    )


def _is_authorized(request: Request, tokens: tuple[str, ...]) -> bool:
    scheme, _, credentials = request.headers.get(AUTHORIZATION_HEADER, "").partition(
        " "
    )
    if scheme.lower() != BEARER_SCHEME.lower() or not credentials:
        return False
    matched = False
    for token in tokens:
        matched |= _token_matches(credentials, token)
    return matched


def _parse_positive_int(raw_value: str | None) -> int | None:
    if not raw_value:
        return None
    try:
        value = int(raw_value)
    except ValueError:
        return None
    return value if value > 0 else None


def detect_worker_count(argv: Sequence[str] | None = None) -> int:
    workers = 1
    for env_name in WORKER_ENV_VARS:
        parsed = _parse_positive_int(os.environ.get(env_name))
        if parsed is not None:
            workers = max(workers, parsed)

    args = list(sys.argv if argv is None else argv)
    for index, arg in enumerate(args):
        if arg == WORKERS_ARG and index + 1 < len(args):
            parsed = _parse_positive_int(args[index + 1])
        elif arg.startswith(WORKERS_ARG_PREFIX):
            parsed = _parse_positive_int(arg.partition("=")[2])
        else:
            continue
        if parsed is not None:
            workers = max(workers, parsed)
    return workers


def warn_if_multiprocess_workers() -> None:
    if os.environ.get(MULTIPROCESS_ENV):
        return
    worker_count = detect_worker_count()
    if worker_count > 1:
        logger.warning(
            "Multiple workers detected (%s) without %s; Prometheus metrics will be incomplete or duplicated until multiprocess mode is configured",
            worker_count,
            MULTIPROCESS_ENV,
        )


def create_metrics_registry(
    *,
    version: str,
    commit: str = "",
    cgroup_root: Path = CGROUP_ROOT,
    pool_provider: Callable[[], Any | None] = get_cached_database_pool,
) -> CollectorRegistry:
    registry = CollectorRegistry()
    ProcessCollector(registry=registry)
    GCCollector(registry=registry)
    PlatformCollector(registry=registry)
    CgroupMemoryCollector(registry, root=cgroup_root)
    DatabasePoolCollector(registry, pool_provider=pool_provider)
    Gauge(
        BUILD_INFO_METRIC,
        BUILD_INFO_DESCRIPTION,
        ["version", "commit"],
        registry=registry,
    ).labels(version=version, commit=commit).set(1)
    return registry


def setup_metrics(
    app: FastAPI,
    *,
    token: str,
    version: str,
    commit: str = "",
    previous_token: str = "",
    registry: CollectorRegistry | None = None,
    cgroup_root: Path = CGROUP_ROOT,
    pool_provider: Callable[[], Any | None] = get_cached_database_pool,
) -> CollectorRegistry:
    metrics_registry = registry or create_metrics_registry(
        version=version,
        commit=commit,
        cgroup_root=cgroup_root,
        pool_provider=pool_provider,
    )

    Instrumentator(
        should_group_status_codes=True,
        should_ignore_untemplated=False,
        should_group_untemplated=True,
        should_include_root_path=False,
        should_instrument_requests_inprogress=False,
        excluded_handlers=[METRICS_HANDLER_PATTERN],
        registry=metrics_registry,
    ).instrument(
        app,
        latency_highr_buckets=HTTP_LATENCY_BUCKETS,
        latency_lowr_buckets=HTTP_LATENCY_BUCKETS,
    )
    app.add_middleware(
        InFlightRequestsMiddleware,
        gauge=Gauge(
            INPROGRESS_METRIC,
            INPROGRESS_DESCRIPTION,
            multiprocess_mode="livesum",
            registry=metrics_registry,
        ),
        excluded_paths=(METRICS_ENDPOINT,),
    )

    primary_token = token.strip()
    prior_token = previous_token.strip()
    accepted_tokens = tuple(
        candidate for candidate in (primary_token, prior_token) if candidate
    )

    async def metrics_endpoint(request: Request) -> Response:
        headers = {CACHE_CONTROL_HEADER: CACHE_CONTROL_NO_STORE}
        if not primary_token:
            return Response(status_code=status.HTTP_404_NOT_FOUND, headers=headers)
        if not _is_authorized(request, accepted_tokens):
            headers[WWW_AUTHENTICATE_HEADER] = BEARER_SCHEME
            return Response(status_code=status.HTTP_401_UNAUTHORIZED, headers=headers)
        headers["Content-Type"] = CONTENT_TYPE_LATEST
        return Response(content=generate_latest(metrics_registry), headers=headers)

    app.add_api_route(
        METRICS_ENDPOINT,
        metrics_endpoint,
        methods=["GET"],
        include_in_schema=False,
    )
    return metrics_registry
