# careerBloom

Career transition companion for people figuring out what comes next. Helping you understand your assets, where you want to go, and how to present yourself along the way, without the pressure of having it all figured out before you start.

## Stack

| Layer    | Tech |
| -------- | ---- |
| Frontend | Vite + React 19, TanStack Router + Query, Zustand, Tailwind CSS 4, bun |
| AI       | LangGraph + LangChain, Groq (primary), Cloudflare Workers AI (fallback) |
| Backend  | FastAPI, SQLAlchemy (async), PostgreSQL (Neon), uv |
| Auth     |  Google + GitHub OAuth, httpOnly session cookies |
| Deploy   | Docker, Render |

## Repo layout

- `src/` — Python app and the uv project root (source of truth and deploy target): `graph/`, `llm/`, `prompts/`, `workflows/`, `cv/`, `auth/`
- `migrations/` — numbered SQL files for schema changes (no Alembic)
- `frontend/` — Vite + React app (bun)
- `docs/` — architecture notes and feature specs

## Setup

### Python (src)

This is the source of truth for new AI code and the uv project root.

```sh
cd src
cp .env.example .env   # fill in the values
uv sync
uv run ruff check --fix .
uv run ruff format .
```

### Run the API

```sh
cd src
uv run uvicorn main:app --reload --port 8000
```

Required env vars:

| Var | Description |
| --- | ----------- |
| `NEON_DATABASE_URL` | PostgreSQL connection string |
| `HMAC_SECRET` | Secret for hashing emails |
| `MASTER_KEY` | Fernet master key that wraps per-user encryption keys (32-byte base64-urlsafe, no default) |
| `SESSION_SECRET` | Secret for signing session cookies |
| `GOOGLE_CLIENT_ID` | For Google sign-in |
| `GOOGLE_CLIENT_SECRET` | For Google sign-in |
| `GITHUB_CLIENT_ID` | For GitHub sign-in |
| `GITHUB_CLIENT_SECRET` | For GitHub sign-in |
| `GROQ_API_KEY` | Groq API key for AI workflows |
| `GROQ_BASE_URL` | Groq OpenAI-compatible base URL |
| `CLOUDFLARE_API_KEY` | Cloudflare Workers AI key (fallback) |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID (fallback) |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `DEBUG` | Enable debug mode (default `false`) |
| `METRICS_TOKEN` | Bearer token for `/metrics`; when unset, `/metrics` returns 404 |
| `METRICS_TOKEN_PREVIOUS` | Optional previous token accepted during rotation |
| `APP_VERSION` | Version label exposed by `app_build_info` (default `1.0.0`) |
| `APP_COMMIT` | Commit label exposed by `app_build_info` |

Generate the `MASTER_KEY` with:
```sh
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### Frontend

```sh
cd frontend
bun install
bun run dev        # http://localhost:5173
bun run lint       # eslint
bun run format     # prettier
bun run build      # production build
```

## Schema migrations

No Alembic. Schema changes are documented as numbered SQL files in `migrations/`.

Convention: `001_description.sql`, `002_description.sql`, etc.
- One file per change
- Files are append-only documentation of what ran against the live DB
- Never edit a file that has already been executed
- New environments: run files in order against the target DB

## Auth

Sign in with Google or GitHub OAuth. Sessions are 7-day httpOnly cookies; the raw token is stored only as a hash.

## Deploy

Single Docker image (Dockerfile) builds the frontend and serves it from FastAPI. Set `CORS_ORIGINS` and `MASTER_KEY` to the deployed values in the host's env vars — `.env` files do not ship with the image.

Health check: `GET /health` deliberately sits at the root, not under `/api/v1` — point uptime probes there.

## Metrics

Prometheus metrics are exposed at `GET /metrics` with bearer token authentication. Request this endpoint with `Authorization: Bearer <METRICS_TOKEN>`. The endpoint returns 404 when `METRICS_TOKEN` is unset and 401 when the token is missing or invalid.

Generate a token with:

```sh
openssl rand -hex 32
```

Generate a token locally with `openssl rand -hex 32`, copy the 64-character output, and set it as `METRICS_TOKEN` in the backend environment. Use the same value as the bearer credential in the Grafana Cloud scrape configuration. Never expose it through a `VITE_` variable or commit it.

The endpoint exposes process, garbage collection object and collection counts, cgroup memory, database pool, build info, and HTTP request metrics. GC metrics are counts only and do not measure pause duration. HTTP metrics use route templates instead of raw paths, exclude `/metrics`, use latency buckets from 5ms through 300s, and keep `/health` under its own handler label so probes can be filtered out in dashboards.

`container_cgroup_peak_available` is `1` when `container_memory_peak_bytes` is available and `0` when the host does not expose cgroup peak usage.

Database pool metrics come from the single shared `get_engine()` engine and include current usage plus `pool_size` and `pool_limit`. Check the connection budget before adding replicas:

```text
workers * replicas * (pool_size + max_overflow) + slack <= Neon plan limit
```

For token rotation without a scrape gap, set the new `METRICS_TOKEN` and the old value as `METRICS_TOKEN_PREVIOUS`, deploy, update the Grafana Cloud scraper to the new token, verify a successful scrape, then clear `METRICS_TOKEN_PREVIOUS` and deploy again.

Use changes in `process_start_time_seconds` as the restart annotation on memory dashboards so OOM restarts are not mistaken for a leak recovering to baseline. Confirm the Grafana Cloud tier retains at least 14 days of metrics before starting the sizing window; upgrade or export periodically if it does not.

The deployed service currently runs one Uvicorn worker. Starting with multiple workers without `PROMETHEUS_MULTIPROC_DIR` logs a warning because multiprocess metrics have not been validated. Keep the single-worker model or use separate replicas until multiprocess mode is explicitly implemented and tested.

## License

Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). See the LICENSE file for the full terms.
