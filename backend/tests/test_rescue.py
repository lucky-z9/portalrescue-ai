import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402

client = TestClient(app)


def test_rescue_nsp_sample_returns_preview_demo_mode() -> None:
    response = client.post(
        "/api/rescue",
        json={
            "question": "NSP mein face authentication error 904 aa raha hai. Kya karun?",
            "language": "hinglish",
            "demo_mode": True,
        },
    )
    assert response.status_code == 200
    data = response.json()

    assert data["demo_mode"] is True
    assert data["demo_notice"] == "DEMO MODE — NOT LIVE"
    assert data["is_sample_match"] is True
    assert data["verification_status"] == "preview"
    assert data["verification_label"] == "PREVIEW"
    assert data["detected_language"] == "hinglish"
    assert data["response_language"] == "hinglish"
    assert len(data["checklist"]) == 3
    assert len(data["sources"]) == 1
    assert "scholarships.gov.in" in data["sources"][0]["domain"]


def test_rescue_custom_query_does_not_fabricate_verified_steps() -> None:
    response = client.post(
        "/api/rescue",
        json={
            "question": "Driving licence renewal process online kya hai?",
            "demo_mode": True,
        },
    )
    assert response.status_code == 200
    data = response.json()

    assert data["demo_mode"] is True
    assert data["demo_notice"] == "DEMO MODE — NOT LIVE"
    assert data["is_sample_match"] is False
    assert data["verification_status"] == "unconfirmed"
    assert data["verification_label"] == "NOT CONFIRMED"
    assert data["checklist"] == []
    assert data["sources"] == []


def test_rescue_rejects_empty_or_whitespace_question() -> None:
    empty_response = client.post("/api/rescue", json={"question": ""})
    whitespace_response = client.post("/api/rescue", json={"question": "   \n\t  "})

    assert empty_response.status_code == 422
    assert whitespace_response.status_code == 422
    assert "please enter a question" in str(whitespace_response.json()).lower()


def test_rescue_language_optional_and_hindi_detection() -> None:
    response = client.post(
        "/api/rescue",
        json={
            "question": "एनएसपी में फेस ऑथेंटिकेशन error 904 आ रहा है",
            "demo_mode": True,
        },
    )
    assert response.status_code == 200
    data = response.json()

    assert data["demo_mode"] is True
    assert data["demo_notice"] == "DEMO MODE — NOT LIVE"
    assert data["detected_language"] == "hi"
    assert data["response_language"] == "hi"
    assert data["verification_status"] == "preview"
