import asyncio
import sys
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from services.portal_health_service import (  # noqa: E402
    PREDEFINED_PORTALS,
    check_all_portals,
)

client = TestClient(main.app)


def test_predefined_portals_match_official_urls() -> None:
    urls = {p.name: p.url for p in PREDEFINED_PORTALS}
    assert urls == {
        "UIDAI": "https://uidai.gov.in/",
        "Income Tax": "https://www.incometax.gov.in/",
        "National Scholarship Portal": "https://scholarships.gov.in/",
        "UMANG": "https://web.umang.gov.in/",
    }


def test_check_all_portals_handles_mixed_outcomes_and_isolates_failures() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        host = request.url.host
        if host == "uidai.gov.in":
            # Simulate HEAD returning 405, fallback GET stream returning 200
            if request.method == "HEAD":
                return httpx.Response(405)
            return httpx.Response(200)
        if host == "www.incometax.gov.in":
            raise httpx.ReadTimeout("Simulated timeout", request=request)
        if host == "scholarships.gov.in":
            raise httpx.ConnectError("Simulated DNS failure", request=request)
        if host == "web.umang.gov.in":
            return httpx.Response(503)
        raise AssertionError(f"Unexpected host requested: {host}")

    transport = httpx.MockTransport(handler)
    result = asyncio.run(check_all_portals(transport=transport))

    assert len(result.portals) == 4
    by_id = {item.id: item for item in result.portals}

    assert by_id["uidai"].status == "Reachable"
    assert by_id["uidai"].http_status == 200
    assert by_id["uidai"].response_time_ms is not None
    assert by_id["uidai"].checked_at is not None

    assert by_id["incometax"].status == "Unable to Verify"
    assert by_id["incometax"].http_status is None
    assert "timed out" in by_id["incometax"].detail.lower()

    assert by_id["nsp"].status == "Unreachable"
    assert by_id["nsp"].http_status is None

    assert by_id["umang"].status == "Unable to Verify"
    assert by_id["umang"].http_status == 503


def test_check_all_portals_follows_redirects_and_flags_access_restrictions() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        host = request.url.host
        if host == "uidai.gov.in":
            if request.url.path == "/":
                return httpx.Response(301, headers={"Location": "https://uidai.gov.in/en/"})
            return httpx.Response(200)
        if host == "www.incometax.gov.in":
            return httpx.Response(403)
        return httpx.Response(200)

    transport = httpx.MockTransport(handler)
    result = asyncio.run(check_all_portals(transport=transport))
    by_id = {item.id: item for item in result.portals}

    assert by_id["uidai"].status == "Reachable"
    assert by_id["uidai"].http_status == 200
    assert by_id["incometax"].status == "Unable to Verify"
    assert by_id["incometax"].http_status == 403
    assert by_id["nsp"].status == "Reachable"
    assert by_id["umang"].status == "Reachable"


def test_portal_health_endpoint_ignores_arbitrary_urls(monkeypatch) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.host in {
            "uidai.gov.in",
            "www.incometax.gov.in",
            "scholarships.gov.in",
            "web.umang.gov.in",
        }
        return httpx.Response(200)

    transport = httpx.MockTransport(handler)

    async def mocked_check_all_portals():
        return await check_all_portals(transport=transport)

    monkeypatch.setattr(main, "check_all_portals", mocked_check_all_portals)

    response = client.get("/api/portal-health?url=https://evil.example.com")
    assert response.status_code == 200
    data = response.json()

    assert len(data["portals"]) == 4
    assert {p["url"] for p in data["portals"]} == {
        "https://uidai.gov.in/",
        "https://www.incometax.gov.in/",
        "https://scholarships.gov.in/",
        "https://web.umang.gov.in/",
    }
    assert all(p["status"] == "Reachable" for p in data["portals"])
    assert "does not guarantee" in data["note"].lower()
