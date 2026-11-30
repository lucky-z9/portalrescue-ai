import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402

client = TestClient(app)


def test_health_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "portalrescue-ai-backend",
        "version": "0.1.0",
    }


def test_cors_allows_localhost_5173() -> None:
    response = client.get(
        "/health",
        headers={"Origin": "http://localhost:5173"},
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_cors_allows_localhost_5175_and_blocks_untrusted_origin() -> None:
    preflight = client.options(
        "/api/rescue",
        headers={
            "Origin": "http://localhost:5175",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5175"

    loopback_5175 = client.get(
        "/health",
        headers={"Origin": "http://127.0.0.1:5175"},
    )
    assert loopback_5175.status_code == 200
    assert loopback_5175.headers.get("access-control-allow-origin") == "http://127.0.0.1:5175"

    blocked = client.get(
        "/health",
        headers={"Origin": "https://untrusted.example.com"},
    )
    assert blocked.status_code == 200
    assert "access-control-allow-origin" not in blocked.headers
