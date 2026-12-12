# Verification

CI runs Ruff, mypy, PostgreSQL-backed pytest, Alembic upgrade/check/downgrade,
OpenAPI/generated-TypeScript drift checks, dependency audit and
repository/container scanning. It enforces 85% overall coverage and 95% for
identity, authorization, compute state transitions, artifact completion and
migration primitives. Run the v2 checks from the repository root with Python
3.13 or newer. To reuse the primary checkout's environment from a linked
worktree, resolve the virtual environment through Git:

```bash
BDA_PYTHON_BIN="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/backend_v2/.venv/bin"
"$BDA_PYTHON_BIN/python" --version
```

```bash
"$BDA_PYTHON_BIN/ruff" check backend_v2
"$BDA_PYTHON_BIN/mypy" backend_v2/app backend_v2/scripts
"$BDA_PYTHON_BIN/pytest" backend_v2/tests --cov=backend_v2/app \
  --cov-report=json:backend_v2/coverage.json
"$BDA_PYTHON_BIN/python" backend_v2/scripts/check_coverage.py backend_v2/coverage.json
"$BDA_PYTHON_BIN/pytest" backend_v2/tests/test_research_package_validation.py \
  --cov=backend_v2.app.research.package_validation --cov-branch --cov-fail-under=95
```

Database tests require a migrated PostgreSQL database and
`BDA_V2_RUN_DB_TESTS=1`. Docker adapter integration tests require a Docker
daemon; LSF smoke tests require a designated non-production queue. Neither is
silently replaced with demo compute in production.

The local suite covers outbox replay, deterministic adapter submission,
manifest path/checksum validation, timeout/cancel races, worker recovery,
two-stage upload failures and the complete domain API contract. Production
cutover still requires the same tests against the supplied Kubernetes,
remote-Docker and LSF environments. Local performance, SSE, Redis/MinIO outage
and migration evidence is recorded in `docs/archive/2026-09-07/validation/V2_LOCAL_ACCEPTANCE.md`; it is not a
substitute for signed production-environment evidence.

Regenerate the checked-in API contract after changing routes or schemas:

```bash
PYTHONPATH=. "$BDA_PYTHON_BIN/python" backend_v2/scripts/export_openapi.py backend_v2/openapi.json
npm --prefix frontend run generate:api
```

Run frontend lint, tests, browser checks, and build from the `frontend`
directory or with `npm --prefix frontend`. Update the browser harness when the
frontend calls a new endpoint. External research fixtures are optional for
public CI. Use `BDA_V2_REQUIRE_RESEARCH_FIXTURES=1` when an authorized private
suite requires the fixture store.
