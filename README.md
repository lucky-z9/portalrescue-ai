# PortalRescue AI

PortalRescue AI is an independent digital public-service assistance platform built to help Indian citizens, students, and farmers understand confusing government portal errors and workflows in **English, Hinglish, and Hindi**.

It is designed around calm, structured, source-backed guidance—never imitating an official government website and never pretending unverified guesses are official facts.

> **Current Status:** MVP Frontend + FastAPI Backend Foundation (**DEMO MODE — NOT LIVE** for AI/Search).  
> Live **Portal Health Monitor** HTTP reachability checks are implemented in the backend. **Gemini** and **Scrapingdog** integrations are planned next and are **not** connected yet.

---

## Table of Contents

1. [Project Purpose & Core Principles](#project-purpose--core-principles)
2. [Completed Features vs. Planned Integrations](#completed-features-vs-planned-integrations)
3. [Technology Stack](#technology-stack)
4. [Architecture Overview](#architecture-overview)
5. [Folder Structure](#folder-structure)
6. [Environment Variable Setup](#environment-variable-setup)
7. [Running Locally on Windows (CMD)](#running-locally-on-windows-cmd)
8. [Running Tests & Builds](#running-tests--builds)
9. [Existing API Endpoints & Demo-Mode Limitations](#existing-api-endpoints--demo-mode-limitations)
10. [Design Reference & Next Steps](#design-reference--next-steps)

---

## Project Purpose & Core Principles

Citizens frequently get stuck on government portals due to cryptic error codes (such as NSP face authentication Error 904), unclear document requirements, or unexpected downtime. PortalRescue AI aims to:

- Let users describe their problem naturally in **Hindi, Hinglish, or English**.
- Plan structured searches restricted strictly to **verified official portal domains** (`.gov.in` / registered domains).
- Present step-by-step checklists, warnings, and clickable official links—or transparently report **Not Confirmed** / **Partially Confirmed** when sources cannot confirm an answer.
- Enforce **privacy by design**: never ask for Aadhaar numbers, OTPs, passwords, or banking credentials, and redact accidental sensitive input before processing or logging.

---

## Completed Features vs. Planned Integrations

### Implemented (Working Today)

- **Stitch-Faithful Responsive UI (Desktop & Mobile):**
  - Landing Page (`/`) with Hero search, language toggle (`English` / `हिंदी`), script auto-detection (`English` / `Hinglish` / `हिंदी`), Guidance Preview, Service Discovery, How It Works, Portal Health Monitor, Service Disruption Intelligence, Explore Services, About, and Footer.
  - Rescue Workspace (`/workspace`) with two-column desktop view, tabbed mobile view (`Rescue Plan` / `Conversation`), verification state switcher (`Preview`, `Partially Confirmed`, `Not Confirmed`, `Processing`, `API Error`, `Empty`), interactive step checklist, copy guidance, and follow-up chat flow.
- **FastAPI Backend Foundation:**
  - `GET /health` liveness check with CORS configured for `http://localhost:5173`.
  - `POST /api/rescue` connected to the React frontend in clearly labeled `DEMO MODE — NOT LIVE`.
  - `GET /api/portal-health` performing real concurrent HTTP header reachability checks via `httpx` on 4 predefined official portals (`UIDAI`, `Income Tax`, `National Scholarship Portal`, `UMANG`).
- **Service Discovery Flow:**
  - All 6 service cards (`Aadhaar`, `PAN Card`, `Scholarships`, `Government Exams`, `Farmer Schemes`, `Payments & Benefits`) open the Rescue Workspace with that category selected and show relevant example questions that submit to `POST /api/rescue`.
- **Service Disruption Intelligence UI:**
  - Category tabs, source-type filters (`Official Notice`, `News Report`, `Other Public Source`), keyword search, reusable `DisruptionCard`, and a transparent `"Live updates not connected yet"` state.
- **Knowledge & Rules Layer (`backend/knowledge/`):**
  - Portal Registry for 6 portals (clearly marking **NSP** as the first MVP portal and the other 5 as planned), strict Official Source URL Validator (anti-lookalike/homograph checks), Privacy Safeguards (PII detection & redaction), and Query Planner + Clarification Rules.
- **Automated Backend Tests (`pytest`):**
  - 16 tests covering `/health`, CORS, mocked `/api/portal-health`, `/api/rescue` validation & demo mode, domain validation, query planning, clarification rules, and privacy redaction.

### Planned (Not Integrated Yet)

- **Gemini API Integration:** Natural-language query understanding and grounded rescue-plan synthesis from fetched official pages.
- **Scrapingdog API Integration:** Live `site:` Google Search, webpage retrieval, and conditional Google News fetching for Service Disruption Intelligence.
- **Full Workflow Support for Planned Portals:** Expanding beyond the NSP MVP into Parivahan / Sarathi, PM-KISAN, UIDAI, Income Tax Portal, and UMANG.

---

## Technology Stack

### Frontend
- **React 19** + **TypeScript**
- **Vite 6** (dev server & production bundler)
- **Tailwind CSS 3** + `@tailwindcss/forms`
- **React Router 7** (`react-router-dom`)
- **Fonts & Icons:** `Inter`, `Noto Sans Devanagari`, `JetBrains Mono`, and `Material Symbols Outlined`

### Backend
- **Python 3.11+** (tested on Python 3.14.6)
- **FastAPI** + **Uvicorn**
- **Pydantic** (request/response validation & schemas)
- **httpx** (async HTTP reachability checks for Portal Health Monitor)
- **python-dotenv** (local `.env` loading)
- **pytest** (automated test suite)

---

## Architecture Overview

```text
[ React + TypeScript Frontend (localhost:5173) ]
        |
        |-- POST /api/rescue --------+
        |-- GET  /api/portal-health  |
        v                            v
[ FastAPI Backend (localhost:8000) ]
   |-- main.py (routes & CORS)
   |-- schemas/ (Pydantic models)
   |-- services/
   |      |-- rescue_service.py --------> [ knowledge/ (Registry, Validator, Privacy, Planner) ]
   |      |-- portal_health_service.py -> [ httpx.AsyncClient -> 4 predefined .gov.in URLs ]
   |
   `-- (Planned next: Gemini + Scrapingdog services plugging into rescue_service & disruption feed)
```

---

## Folder Structure

```text
PortalRescue-AI/
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── README.md
├── docs/
│   └── API_INTEGRATION_CHECKLIST.md
├── design-reference/                     # Preserved Stitch reference exports
│   ├── portalrescue_ai_design_system.md
│   ├── portalrescue_ai_landing_page_desktop/code.html
│   ├── portalrescue_ai_landing_page_mobile/code.html
│   ├── portalrescue_ai_rescue_workspace_desktop/code.html
│   └── portalrescue_ai_rescue_workspace_mobile/code.html
├── src/                                  # React + TypeScript frontend
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── vite-env.d.ts
│   ├── types/
│   │   └── portal.ts
│   ├── utils/
│   │   └── language.ts
│   ├── data/
│   │   ├── landingData.ts
│   │   └── workspaceData.ts
│   ├── services/
│   │   ├── rescueApi.ts
│   │   ├── portalHealthApi.ts
│   │   └── disruptionFeedService.ts
│   ├── pages/
│   │   ├── LandingPage.tsx
│   │   └── RescueWorkspacePage.tsx
│   └── components/
│       ├── BrandMark.tsx
│       ├── MaterialIcon.tsx
│       ├── SiteHeader.tsx
│       ├── SiteFooter.tsx
│       ├── landing/
│       │   ├── HeroSection.tsx
│       │   ├── GuidancePreviewSection.tsx
│       │   ├── ServiceDiscoverySection.tsx
│       │   ├── HowItWorksSection.tsx
│       │   ├── PortalHealthSection.tsx
│       │   ├── DisruptionFeedSection.tsx
│       │   ├── DisruptionCard.tsx
│       │   ├── ExploreServicesSection.tsx
│       │   └── AboutSection.tsx
│       └── workspace/
│           ├── WorkspaceHeader.tsx
│           ├── ServiceCategoryExamples.tsx
│           ├── ConversationPanel.tsx
│           ├── AgentTimelineCard.tsx
│           └── RescueResultCard.tsx
└── backend/                              # Python FastAPI backend
    ├── .env.example
    ├── main.py
    ├── requirements.txt
    ├── knowledge/                        # Rules & portal metadata (separate from API clients)
    │   ├── __init__.py
    │   ├── portal_registry.py
    │   ├── source_validator.py
    │   ├── privacy.py
    │   └── query_planner.py
    ├── schemas/
    │   ├── __init__.py
    │   ├── rescue.py
    │   └── portal_health.py
    ├── services/
    │   ├── __init__.py
    │   ├── rescue_service.py
    │   └── portal_health_service.py
    └── tests/
        ├── test_health.py
        ├── test_knowledge_layer.py
        ├── test_portal_health.py
        └── test_rescue.py
```

---

## Environment Variable Setup

**Important:** Never put real API keys in frontend files (`src/`), never prefix secret keys with `VITE_`, and never commit `.env` to GitHub. `.gitignore` already excludes `.env` and `backend/.env`.

1. Copy the example environment file in Windows CMD from the project root:

```cmd
copy backend\.env.example backend\.env
```

2. Open `backend\.env` if you want to adjust local settings:

```env
PORT=8000
FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Keep blank until Gemini and Scrapingdog integrations are added:
GEMINI_API_KEY=
SCRAPINGDOG_API_KEY=
```

*(Optional frontend override)*: By default, the React app calls `http://localhost:8000`. If you ever run the backend on another local URL, you can define `VITE_API_BASE_URL` in a local `.env` (never store secrets in `VITE_*` variables).

---

## Running Locally on Windows (CMD)

Open **two separate Windows Command Prompt (`cmd.exe`) windows** in the `PortalRescue-AI` folder.

### Terminal 1 — Backend (FastAPI)

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Once started, the backend runs at `http://localhost:8000` (interactive Swagger docs at `http://localhost:8000/docs`).

*(If you already created `backend\.venv` earlier, you only need `.venv\Scripts\activate.bat` and `uvicorn main:app --reload --port 8000`.)*

### Terminal 2 — Frontend (React + Vite)

```cmd
npm install
npm run dev
```

Once started, open `http://localhost:5173` in your browser.

---

## Running Tests & Builds

### Backend Tests (`pytest`)

From the project root in CMD:

```cmd
backend\.venv\Scripts\python.exe -m pytest backend/tests -v
```

### Frontend TypeScript Check & Production Build

From the project root in CMD:

```cmd
npm run typecheck
npm run build
```

---

## Existing API Endpoints & Demo-Mode Limitations

| Method & Path | Purpose | Current Behavior / Limitations |
| :--- | :--- | :--- |
| `GET /health` | Backend liveness check | Returns `{"status": "ok", "service": "portalrescue-ai-backend", "version": "0.1.0"}`. Does not check external APIs. |
| `POST /api/rescue` | Rescue guidance endpoint | **DEMO MODE — NOT LIVE.** Rejects empty/whitespace questions (`422`), redacts accidental PII, runs query planning, and returns a `PREVIEW` sample **only** for the NSP Error 904 example. Other queries return `NOT CONFIRMED` without inventing steps or sources. |
| `GET /api/portal-health` | Live portal HTTP check | Checks **only** the 4 predefined URLs (`uidai.gov.in`, `www.incometax.gov.in`, `scholarships.gov.in`, `web.umang.gov.in`) using `HEAD` (falling back to header-only `GET` stream). A `Reachable` homepage does **not** guarantee login, e-KYC, or payment services on that portal are working. Some portals may return `403` or time out for automated requests (`Unable to Verify`). |

### Additional Demo-Mode Limitations
- **Service Disruption Intelligence:** Displays `"Live updates not connected yet"` alongside clearly labeled `ILLUSTRATIVE SAMPLE` layout cards (`No live date`). Live announcements and news are not fetched until Scrapingdog is integrated.
- **Voice Input Button:** Marked as planned (`Voice input is planned for a future update`).

---

## Design Reference & Next Steps

- All original Stitch HTML & design system tokens are preserved in `design-reference/`.
- Before wiring external APIs after the Scrapingdog workshop, follow the step-by-step checklist in [docs/API_INTEGRATION_CHECKLIST.md](file:///c:/Users/hp/OneDrive/Documents/PortalRescue-AI/docs/API_INTEGRATION_CHECKLIST.md).
