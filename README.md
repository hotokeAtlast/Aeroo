# Aeroo — Family PM2.5 Exposure Budget & Winter Smog Assistant

**Aeroo** is a GenAI-powered environmental health assistant built for **Virtual PromptWars — Challenge 6** to help families and communities navigate severe winter smog and urban air pollution.

Instead of showing a single abstract AQI number, **Aeroo gives each family member a personal daily PM2.5 exposure budget** (like a daily calorie budget). By mapping commutes, school pickups, kitchen cooking, markets, and indoor hours against hourly winter thermal-inversion curves, Aeroo makes the health and emissions impact of everyday choices concrete and personal:

> *"By School Pickup & Curb Wait (6:00 PM), Maya's budget reaches 101.5% used (50.5% from this block alone). Moving School Pickup & Curb Wait from 6:00 PM to 4:00 PM saves 20.5% of Maya's budget."*

---

## How GenAI Is Used

Aeroo integrates Google's **Gemini API** (`@google/genai` SDK) strictly on the Express backend (`server.ts`) so API keys stay server-side and every prompt is grounded in the family's live calculated PM2.5 ledger.

### Token-Efficient Model Strategy
- **Primary model: `gemini-3.1-flash-lite`** — Aeroo uses Gemini's lightest active Flash-Lite model with minimal thinking overhead (`ThinkingLevel.MINIMAL` default) and concise system instructions to keep token consumption and latency low during everyday household use.
- **Resilient failover**: If the primary endpoint experiences a transient `503 UNAVAILABLE` spike or timeout, the server automatically fails over cleanly to `gemini-4-hydrogen` (`ThinkingLevel.LOW`) and surfaces clear, human-readable error messages when the API is unreachable—never masking errors with fake responses.

### GenAI Capabilities in Aeroo
1. **Structured Daily Action Brief (`POST /api/assistant/brief`)**
   - Uses Gemini structured JSON output (`responseMimeType: "application/json"` with a typed `responseSchema`) grounded in the household's real city, hourly peak/clean-window PM2.5 values, and every family member's scheduled exposure breakdown.
   - Returns a prioritized brief split into **Routine Timing & Swaps**, **Budget-Friendly Indoor Air Quality Hacks** (with local cost estimates), and **Low-Emission Sustainable Alternatives** explaining both personal lung benefit and emissions impact.
2. **Context-Grounded Smog Coach Chat (`POST /api/assistant/chat`)**
   - Multi-turn Q&A where every reply receives the active household's current PM2.5 budgets, schedules, and city smog profile.
   - Helps parents and households answer practical questions (e.g., bringing a child under 100% budget without missing school, comparing gas frying vs. induction cooking, or choosing low-cost bedroom filtration).
3. **Shareable Community & School Advisory Drafter (`POST /api/assistant/community-notice`)**
   - Turns the Community Playbook's calculated collective impact (children protected, mg of PM2.5 avoided daily, weekly kg CO₂ cut, and today's cleanest afternoon window) into a calm, neighborly bulletin ready to copy into a School Parent Group, Apartment/RWA board, or Neighborhood Carpool chat.

---

## Core Application Features

### 1. Personal Daily PM2.5 Exposure Budget (`Daily Budget`)
- **Built Exclusively for India**: Ships with 15 major Indian cities (**Delhi NCR, Gurugram, Noida, Lucknow, Kanpur, Patna, Kolkata, Mumbai, Jaipur, Chandigarh, Ahmedabad, Pune, Bengaluru, Hyderabad, Chennai**) plus an India-only city/town search (`GET /api/india-cities`, filtered strictly to `countryCode=IN` and India's geographic bounds).
- **Live Real-Time PM2.5 & PM10 Data**: Defaults directly to live current and 24-hour IST hourly **PM2.5** and **PM10** forecasts fetched through `/api/air-quality` (powered by Open-Meteo Air Quality API), alongside an optional **Severe Smog Sim** mode to stress-test peak winter inversion episodes.
- **Age & Sensitivity-Calibrated Caps**: Separate protective daily inhaled PM2.5 caps (µg) and respiratory ventilation rates for **Children** (`220 µg`), **Asthma / Respiratory Sensitive** (`190 µg`), **Seniors 65+** (`235 µg`), and **Healthy Adults** (`310 µg`).
- **24-Hour PM2.5 & PM10 Timeline**: Interactive SVG chart plotting hourly ambient **PM2.5** (solid line) and coarse **PM10** dust (dashed line), highlighting the **Afternoon Clean Window** and overlaying each member's scheduled blocks by budget impact.
- **One-Click Concrete Routine Swaps**: Deterministic engine (`src/lib/exposureEngine.ts`) identifies highest-leverage changes—shifting outdoor errands/pickups to the afternoon clean window, switching unvented LPG tadka/frying to induction/chimney, moving from open two-wheeler commute to enclosed metro/AC transit, running a HEPA or DIY fan+MERV-13 purifier, or adding a fitted N95 respirator—with instant 1-click apply and undo.
- **Full Activity & Household Management**: Add, edit, and delete activities with real-time exposure cost previews, add custom family members, and persist changes automatically in `localStorage`.

### 2. Indoor Air Quality & Low-Emission Hacks Simulator (`Indoor Hacks`)
- Interactive household-wide what-if simulator for practical interventions:
  - **DIY Corsi-Rosenthal Box / True HEPA** (cuts indoor infiltration from 38% to 10%)
  - **Door Draft Seals + Wet Mopping Routine** (cuts infiltration to 23% and stops dust resuspension)
  - **Induction / Pressure Cooking + Exhaust Hood** (eliminates `+135 µg/m³` unvented frying spikes and lowers fossil fuel CO₂)
  - **Enclosed Metro / Shared Electric Commute** (cuts roadside exposure ~70% and avoids tailpipe CO₂)
- Previews per-member baseline vs. projected budget `%`, daily PM2.5 µg avoided, and daily kg CO₂ reduced—and lets families apply selected upgrades directly to their live schedule.

### 3. Community & School Collective Impact (`Community Impact`)
- Interactive neighborhood pledge modeler for 10–250 participating families coordinating school pickup timing, carpool/metro adoption, and zero evening leaf/biomass burning.
- Quantifies **children protected**, **daily PM2.5 kept out of developing lungs (mg)**, **weekly CO₂ avoided (kg)**, and **estimated school-gate peak curb plume reduction (%)**, paired with the Gemini advisory drafter.

---

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Lucide icons
- **Backend**: Express API (`api/_app.ts`) mounted by `server.ts` locally (Vite middleware in dev, `dist/` in production) and exposed as Vercel Serverless Functions (`api/*.ts` + `vercel.json`) in production
- **GenAI**: `@google/genai` SDK (`gemini-3.1-flash-lite` primary)
- **Live Air Quality Data**: Open-Meteo Air Quality API proxied via `GET /api/air-quality`
- **Pure Domain Engine & Tests**: Decoupled PM2.5 dose, swap optimizer, hack simulator, and community impact math in `src/lib/exposureEngine.ts`, covered by deterministic `node:test` unit tests in `src/lib/exposureEngine.test.ts`.

### Project Structure

```text
├── api/
│   ├── _app.ts                        # Shared Express API app (Gemini + Open-Meteo routes)
│   ├── air-quality.ts                 # Vercel Serverless endpoint: GET /api/air-quality
│   ├── india-cities.ts                # Vercel Serverless endpoint: GET /api/india-cities
│   └── assistant/
│       ├── brief.ts                   # Vercel Serverless endpoint: POST /api/assistant/brief
│       ├── chat.ts                    # Vercel Serverless endpoint: POST /api/assistant/chat
│       └── community-notice.ts        # Vercel Serverless endpoint: POST /api/assistant/community-notice
├── server.ts                          # Local Express server (mounts api/_app.ts + Vite/dist)
├── vercel.json                        # Vercel build, outputDirectory, and SPA fallback config
├── src/
│   ├── App.tsx                        # Workspace shell, sidebar roster, persistence & state
│   ├── lib/
│   │   ├── exposureEngine.ts          # Pure PM2.5 exposure dose, swap & community math
│   │   ├── exposureEngine.test.ts     # Node test suite for core exposure logic
│   │   └── seedData.ts                # City winter smog profiles, sample household & hacks
│   └── components/
│       ├── DailyBudgetView.tsx        # Hero budget meter, swaps & activity ledger table
│       ├── ExposureTimelineChart.tsx  # Interactive 24h inversion curve + schedule overlay
│       ├── SmogCoachView.tsx          # Gemini Action Brief & grounded household Q&A
│       ├── IndoorHacksView.tsx        # Household indoor air & low-emission hack simulator
│       ├── CommunityPlaybookView.tsx  # Collective impact modeler & AI notice drafter
│       ├── ActivityModal.tsx          # Log/edit activity modal with live budget preview
│       ├── AddMemberModal.tsx         # Add custom family member modal
│       └── MemberAvatar.tsx           # Avatar component with monogram fallback
└── README.md
```

---

## Running Locally

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your `GEMINI_API_KEY`:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   ```
3. **Start the development server (port 3000)**
   ```bash
   npm run dev
   ```
4. **Run unit tests, type-check, and production build**
   ```bash
   npx tsx --test src/lib/exposureEngine.test.ts
   npm run lint
   npm run build
   ```

---

## Deploying to Vercel

Aeroo is configured out of the box for Vercel using `vercel.json` and serverless endpoints under `api/`:

1. Import the repository into Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist` — automatically configured via `vercel.json`).
2. Add `GEMINI_API_KEY` under **Project Settings → Environment Variables** so `/api/assistant/brief`, `/api/assistant/chat`, and `/api/assistant/community-notice` can authenticate with Gemini.
3. Deploy — static assets are served from `dist/` and all `/api/*` endpoints run as Vercel Serverless Functions.
