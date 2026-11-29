# API Integration Checklist (Scrapingdog & Gemini)

This checklist prepares **PortalRescue AI** for connecting **Scrapingdog** (live web discovery & news) and **Google Gemini** (language understanding & grounded synthesis) after the Scrapingdog workshop.

> **Important Rule:** Keep all API keys strictly in `backend/.env`. Never expose keys in `src/`, never prefix keys with `VITE_`, and never commit `.env` files to GitHub.

---

## 1. Environment Variable Setup (Do This First)

1. Copy the template file from the project root (Windows CMD):

```cmd
copy backend\.env.example backend\.env
```

2. Verify `backend/.env` is ignored by Git:

```cmd
git status
```

`backend/.env` must **not** appear in `git status`.

3. Keep `backend/.env` structured like this (fill values locally only):

```env
PORT=8000
FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
GEMINI_API_KEY=your_gemini_api_key_here
SCRAPINGDOG_API_KEY=your_scrapingdog_api_key_here
```

---

## 2. Scrapingdog Workshop Checklist

Use this list during the workshop to confirm every detail before writing integration code. Do **not** guess quotas, endpoints, or parameter names—verify each item directly with the workshop documentation/instructors.

### A. Credentials & Account Limits to Confirm
- [ ] Where is the Scrapingdog API key generated and rotated in the dashboard?
- [ ] What is the exact plan/workshop credit allowance, and when do workshop credits expire?
- [ ] How many credits does **each** API type consume per request:
  - Google Search API?
  - Google News API?
  - General Web Scraping API (standard vs. JS-rendered)?
- [ ] What are the exact rate limits (requests per second / concurrent connections)?
- [ ] What HTTP status codes indicate quota exhausted, rate limited, or invalid key (e.g., `401`, `402`, `429`)?

### B. Exact Endpoints & Query Parameters to Confirm
- [ ] Exact endpoint URL and query parameter names for **Scrapingdog Google Search API** (e.g., `api_key`, `query`, `country`, `results`/`num`, `page`).
- [ ] Does Google Search support `site:` operators reliably (for example, `site:scholarships.gov.in NSP OTR error 904` from `backend/knowledge/query_planner.py`)?
- [ ] Exact endpoint URL and parameters for **Scrapingdog Google News API** (for conditional news lookup in Service Disruption Intelligence).
- [ ] Exact endpoint URL and parameters for **Scrapingdog Web Scraper** to fetch official `.gov.in` page content (whether `dynamic=false` works for static `.gov.in` pages and what timeout is recommended).
- [ ] Does the scraper return raw HTML, cleaned text/Markdown, or structured JSON?
- [ ] How are PDFs or official circulars handled if a Google Search result links to a `.pdf`?

### C. Integration Mapping in PortalRescue AI
- [ ] Create `backend/services/scrapingdog_service.py` (keep separate from `backend/knowledge/`).
- [ ] Read `SCRAPINGDOG_API_KEY` from environment variables; fail cleanly with a user-friendly error state if missing.
- [ ] Pass `intent.planned_queries` from `backend/knowledge/query_planner.py` (`build_search_intent`) — **never** pass unredacted user text containing Aadhaar numbers, OTPs, or passwords.
- [ ] Filter every returned search/news URL through `validate_official_url(..., portal_id=...)` in `backend/knowledge/source_validator.py` before fetching or displaying official sources.
- [ ] Add a backend endpoint (e.g., `GET /api/disruptions`) to replace the frontend placeholder in `src/services/disruptionFeedService.ts`, keeping `includeGoogleNews` conditional so credits are not wasted unnecessarily.
- [ ] Cache repeated identical queries briefly in memory (during a demo/hackathon) to avoid burning credits on refreshes.

### D. Scrapingdog Testing Checklist
- [ ] Write mocked `httpx.MockTransport` unit tests for search, page fetch, timeout, `429` rate limit, and empty-result cases (so `pytest` stays fast and offline-safe).
- [ ] Perform **1–2 low-volume live tests** using the NSP Error 904 query (`site:scholarships.gov.in`) and inspect returned URLs and credits used.
- [ ] Verify that lookalike or non-official URLs are dropped by `source_validator.py`.
- [ ] Verify the Rescue Workspace shows the **API Error** or **Not Confirmed** state cleanly if Scrapingdog fails or returns zero valid results.

---

## 3. Gemini Integration Checklist

### A. Credentials, Model & SDK Setup to Confirm
- [ ] Confirm `GEMINI_API_KEY` is active (Google AI Studio) and stored only in `backend/.env`.
- [ ] Confirm which official Python SDK package to install in `backend/requirements.txt` (for example, `google-genai`) and pin a working version.
- [ ] Confirm the target Gemini model ID and its requests-per-minute (RPM) / tokens-per-minute (TPM) limits for your tier.
- [ ] Confirm structured JSON output support (`response_mime_type="application/json"` / Pydantic schema) in the chosen SDK.

### B. Modular Integration Plan
- [ ] Create `backend/services/gemini_service.py` (separate from `backend/knowledge/`).
- [ ] **Step 1 — Query Understanding (Optional enhancement):** Use Gemini to help extract `portal`, `service`, `error_code`, `state`, `scheme`, `academic_year`, and user language (`en`, `hi`, `hinglish`), while still enforcing `backend/knowledge/query_planner.py` clarification rules.
- [ ] **Step 2 — Grounded Answer Synthesis:** Feed Gemini **only** the sanitized question (`redact_sensitive_text`) plus extracted snippets from **validated official URLs** (`source_validator.py`).
- [ ] Instruct Gemini strictly:
  - Do **not** invent steps, dates, deadlines, or error fixes not present in the retrieved official text.
  - Set `verification_status` accurately:
    - Confirm only when retrieved official sources directly support the steps.
    - Use `partial` (`PARTIALLY CONFIRMED`) if some parts (like state deadlines) are missing.
    - Use `unconfirmed` (`NOT CONFIRMED`) with empty checklist if sources conflict or do not confirm the answer.
  - Respond in the user's detected/selected language (`English`, `Hinglish`, or `हिंदी`).
  - Never request Aadhaar numbers, OTPs, passwords, or banking details (`filter_safe_clarifications`).
- [ ] Update `backend/services/rescue_service.py` so real Gemini + Scrapingdog pipeline runs when keys are configured, and falls back cleanly (with clear error/demo messaging—never silent fake answers) if keys are absent.
- [ ] Update the Rescue Workspace verification status mapping once live verification is active (preserving transparent `DEMO MODE` indicators whenever running in demo fallback).

### C. Gemini Testing Checklist
- [ ] Mock Gemini client responses in `pytest` to test valid JSON output, `partial` / `unconfirmed` handling, malformed AI output fallback, and API timeout/error handling.
- [ ] Verify privacy redaction runs **before** any prompt is sent to Gemini (`test_knowledge_layer.py` + new Gemini unit tests).
- [ ] Test English, Hinglish, and Hindi responses end-to-end with the NSP Error 904 MVP flow.
- [ ] Verify `npm run typecheck`, `npm run build`, and `pytest backend/tests -v` all pass after integration.
