from prometheus_client import Gauge
from starlette.types import ASGIApp, Receive, Scope, Send

INPROGRESS_METRIC = "http_requests_inprogress"
INPROGRESS_DESCRIPTION = "Number of HTTP requests currently in progress"


class InFlightRequestsMiddleware:
    def __init__(
        self,
        app: ASGIApp,
        gauge: Gauge,
        excluded_paths: tuple[str, ...] = (),
    ) -> None:
        self.app = app
        self.gauge = gauge
        self.excluded_paths = excluded_paths

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope.get("path") in self.excluded_paths:
            await self.app(scope, receive, send)
            return
        self.gauge.inc()
        try:
            await self.app(scope, receive, send)
        finally:
            self.gauge.dec()
