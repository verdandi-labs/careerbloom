import logging
import re
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from prometheus_client import CONTENT_TYPE_LATEST, CollectorRegistry, generate_latest

from metrics.collectors import CgroupMemoryCollector, DatabasePoolCollector
from metrics.instrumentation import (
    MULTIPROCESS_ENV,
    WORKER_ENV_VARS,
    create_metrics_registry,
    detect_worker_count,
    setup_metrics,
    warn_if_multiprocess_workers,
)

TOKEN = "test-metrics-token-0123456789abcdef"
PREVIOUS_TOKEN = "previous-metrics-token-fedcba9876543210"
AUTH_HEADERS = {"Authorization": f"Bearer {TOKEN}"}
PREVIOUS_AUTH_HEADERS = {"Authorization": f"Bearer {PREVIOUS_TOKEN}"}
METRICS_ENDPOINT = "/metrics"


def _build_app(
    *,
    token: str = TOKEN,
    previous_token: str = "",
    version: str = "test",
    commit: str = "abc123",
    registry: CollectorRegistry | None = None,
    cgroup_root: Path | None = None,
) -> FastAPI:
    app = FastAPI()
    if registry is None:
        registry = create_metrics_registry(
            version=version,
            commit=commit,
            **({"cgroup_root": cgroup_root} if cgroup_root is not None else {}),
        )
    setup_metrics(
        app,
        token=token,
        previous_token=previous_token,
        version=version,
        commit=commit,
        registry=registry,
    )

    @app.get("/api/v1/applications/{application_id}")
    async def get_application(application_id: str):
        return {"application_id": application_id}

    @app.get("/health")
    async def health():
        return {"status": "ok"}

    return app


def _metric_value(output: str, metric_name: str) -> float:
    match = re.search(
        rf"^{re.escape(metric_name)} ([0-9.eE+-]+)$",
        output,
        re.MULTILINE,
    )
    assert match is not None, f"Missing metric {metric_name}"
    return float(match.group(1))


def _labeled_metric_value(
    output: str,
    metric_name: str,
    labels: str,
) -> float:
    match = re.search(
        rf"^{re.escape(metric_name)}\{{{re.escape(labels)}\}} ([0-9.eE+-]+)$",
        output,
        re.MULTILINE,
    )
    assert match is not None, f"Missing metric {metric_name} with labels {labels}"
    return float(match.group(1))


def test_metrics_endpoint_requires_configured_token():
    app = _build_app(token="")

    with TestClient(app) as client:
        unauthorized = client.get(METRICS_ENDPOINT)
        authenticated = client.get(METRICS_ENDPOINT, headers=AUTH_HEADERS)

    assert unauthorized.status_code == 404
    assert authenticated.status_code == 404
    assert unauthorized.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Bearer wrong-token"},
        {"Authorization": "Basic dXNlcjpwYXNz"},
        {"Authorization": "Bearer "},
        {"Authorization": "Bearer"},
    ],
)
def test_metrics_endpoint_rejects_invalid_authorization(headers):
    app = _build_app()

    with TestClient(app) as client:
        response = client.get(METRICS_ENDPOINT, headers=headers)

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.headers["cache-control"] == "no-store"
    assert response.text == ""


def test_metrics_endpoint_does_not_accept_query_token():
    app = _build_app()

    with TestClient(app) as client:
        response = client.get(f"{METRICS_ENDPOINT}?token={TOKEN}")

    assert response.status_code == 401
    assert response.text == ""


def test_metrics_endpoint_accepts_previous_token_during_rotation():
    app = _build_app(previous_token=PREVIOUS_TOKEN)

    with TestClient(app) as client:
        primary_response = client.get(METRICS_ENDPOINT, headers=AUTH_HEADERS)
        previous_response = client.get(
            METRICS_ENDPOINT,
            headers=PREVIOUS_AUTH_HEADERS,
        )

    assert primary_response.status_code == 200
    assert previous_response.status_code == 200


def test_metrics_endpoint_returns_prometheus_output_and_build_info():
    app = _build_app(version="2.3.4", commit="deadbeef")

    with TestClient(app) as client:
        response = client.get(METRICS_ENDPOINT, headers=AUTH_HEADERS)

    assert response.status_code == 200
    assert response.headers["content-type"] == CONTENT_TYPE_LATEST
    assert response.headers["cache-control"] == "no-store"
    assert "app_build_info" in response.text
    assert 'commit="deadbeef"' in response.text
    assert 'version="2.3.4"' in response.text
    assert "http_requests_total" in response.text
    assert "python_gc_objects_collected_total" in response.text


def test_metrics_endpoint_is_hidden_from_openapi():
    app = _build_app()

    assert METRICS_ENDPOINT not in app.openapi()["paths"]


def test_http_metrics_use_route_templates_and_exclude_metrics_endpoint():
    app = _build_app()

    with TestClient(app) as client:
        client.get("/api/v1/applications/secret-application-id?token=leak-me")
        client.get("/unmatched-secret-route")
        client.get("/health")
        client.get(METRICS_ENDPOINT, headers=AUTH_HEADERS)
        response = client.get(METRICS_ENDPOINT, headers=AUTH_HEADERS)

    output = response.text
    assert "secret-application-id" not in output
    assert "leak-me" not in output
    assert "unmatched-secret-route" not in output
    assert 'handler="/api/v1/applications/{application_id}"' in output
    assert 'handler="/health"' in output
    assert 'handler="none"' in output
    assert 'handler="/metrics"' not in output
    assert "http_request_duration_seconds_bucket" in output
    assert 'le="0.005"' in output
    assert 'le="300.0"' in output
    assert "http_requests_inprogress" in output
    assert "http_response_size_bytes_count" in output


def test_cgroup_collector_reads_current_peak_and_limit(tmp_path):
    (tmp_path / "memory.current").write_text("123456\n", encoding="utf-8")
    (tmp_path / "memory.peak").write_text("654321\n", encoding="utf-8")
    (tmp_path / "memory.max").write_text("1048576\n", encoding="utf-8")
    registry = CollectorRegistry()
    CgroupMemoryCollector(registry, root=tmp_path)

    output = generate_latest(registry).decode("utf-8")

    assert _metric_value(output, "container_memory_current_bytes") == 123456
    assert _metric_value(output, "container_cgroup_peak_available") == 1
    assert _metric_value(output, "container_memory_peak_bytes") == 654321
    assert _metric_value(output, "container_memory_limit_bytes") == 1048576


def test_cgroup_collector_omits_unlimited_limit(tmp_path):
    (tmp_path / "memory.current").write_text("1024\n", encoding="utf-8")
    (tmp_path / "memory.max").write_text("max\n", encoding="utf-8")
    registry = CollectorRegistry()
    CgroupMemoryCollector(registry, root=tmp_path)

    output = generate_latest(registry).decode("utf-8")

    assert _metric_value(output, "container_memory_current_bytes") == 1024
    assert _metric_value(output, "container_cgroup_peak_available") == 0
    assert "container_memory_peak_bytes" not in output
    assert "container_memory_limit_bytes" not in output


def test_cgroup_collector_falls_back_to_cgroup_v1(tmp_path):
    cgroup_dir = tmp_path / "memory"
    cgroup_dir.mkdir()
    (cgroup_dir / "memory.usage_in_bytes").write_text("111\n", encoding="utf-8")
    (cgroup_dir / "memory.max_usage_in_bytes").write_text(
        "222\n",
        encoding="utf-8",
    )
    (cgroup_dir / "memory.limit_in_bytes").write_text("333\n", encoding="utf-8")
    registry = CollectorRegistry()
    CgroupMemoryCollector(registry, root=tmp_path)

    output = generate_latest(registry).decode("utf-8")

    assert _metric_value(output, "container_memory_current_bytes") == 111
    assert _metric_value(output, "container_cgroup_peak_available") == 1
    assert _metric_value(output, "container_memory_peak_bytes") == 222
    assert _metric_value(output, "container_memory_limit_bytes") == 333


def test_metrics_endpoint_exposes_cgroup_metrics(tmp_path):
    (tmp_path / "memory.current").write_text("4096\n", encoding="utf-8")
    app = _build_app(cgroup_root=tmp_path)

    with TestClient(app) as client:
        response = client.get(METRICS_ENDPOINT, headers=AUTH_HEADERS)

    assert response.status_code == 200
    assert _metric_value(response.text, "container_memory_current_bytes") == 4096
    assert _metric_value(response.text, "container_cgroup_peak_available") == 0


class FakePool:
    def checkedout(self) -> int:
        return 2

    def checkedin(self) -> int:
        return 3

    def overflow(self) -> int:
        return 1

    def size(self) -> int:
        return 5


def test_database_pool_collector_reports_pool_states():
    registry = CollectorRegistry()
    DatabasePoolCollector(
        registry,
        pool_provider=lambda: FakePool(),
        max_overflow=10,
    )

    output = generate_latest(registry).decode("utf-8")

    assert (
        _labeled_metric_value(
            output,
            "db_pool_connections",
            'state="checked_out"',
        )
        == 2
    )
    assert _labeled_metric_value(output, "db_pool_connections", 'state="idle"') == 3
    assert _labeled_metric_value(output, "db_pool_connections", 'state="overflow"') == 1
    assert (
        _labeled_metric_value(output, "db_pool_connections", 'state="pool_size"') == 5
    )
    assert (
        _labeled_metric_value(output, "db_pool_connections", 'state="pool_limit"') == 15
    )


def test_database_pool_collector_skips_without_engine():
    registry = CollectorRegistry()
    DatabasePoolCollector(registry, pool_provider=lambda: None)

    output = generate_latest(registry).decode("utf-8")

    assert "db_pool_connections" not in output


def _clear_worker_env(monkeypatch):
    for env_name in WORKER_ENV_VARS:
        monkeypatch.delenv(env_name, raising=False)
    monkeypatch.delenv(MULTIPROCESS_ENV, raising=False)


def test_detect_worker_count_from_env_and_cli(monkeypatch):
    _clear_worker_env(monkeypatch)
    assert detect_worker_count(["uvicorn", "main:app"]) == 1
    assert detect_worker_count(["uvicorn", "main:app", "--workers", "4"]) == 4
    assert detect_worker_count(["uvicorn", "main:app", "--workers=3"]) == 3

    monkeypatch.setenv("WEB_CONCURRENCY", "5")
    assert detect_worker_count(["uvicorn", "main:app"]) == 5


def test_warn_if_multiprocess_workers_without_multiprocess_env(monkeypatch, caplog):
    _clear_worker_env(monkeypatch)
    monkeypatch.setattr(sys, "argv", ["uvicorn", "main:app", "--workers", "4"])

    with caplog.at_level(logging.WARNING, logger="startup"):
        warn_if_multiprocess_workers()

    assert "Multiple workers detected" in caplog.text
    assert "PROMETHEUS_MULTIPROC_DIR" in caplog.text


def test_warn_if_multiprocess_workers_skips_configured_multiprocess(
    monkeypatch, caplog
):
    _clear_worker_env(monkeypatch)
    monkeypatch.setattr(sys, "argv", ["uvicorn", "main:app", "--workers", "4"])
    monkeypatch.setenv(MULTIPROCESS_ENV, "/tmp/prometheus-multiprocess")

    with caplog.at_level(logging.WARNING, logger="startup"):
        warn_if_multiprocess_workers()

    assert "Multiple workers detected" not in caplog.text
