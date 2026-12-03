# Ek भारत.AI

One repository for the whole platform: the website, and Vidya — the AI Tutor — with her backend.

| Folder | What it is |
|---|---|
| `src/`, `public/`, `index.html` | The website (Vite + React 19 + TypeScript + Tailwind CSS v4, React Router 7, GSAP, Three.js, @xyflow/react) |
| `server/vidya-gateway.mjs` | Vidya gateway: Google sign-in, visitor time limits, the only way from the browser to the Tutor API |
| `server/server.js` | Contact and enquiry mail server |
| `platform/` | Tutor platform (imported from `ekbharat-platform` with its history): API and worker (`apps/api`, `apps/worker`), the Vidya app (`apps/tutor-demo`), the LangGraph tutor agent (`modules/education-agents/tutor-agent`), AI gateway and provider adapters (`packages/`), database migrations, maths solver (`services/math-solver`), tooling and tests. Its own notes: `platform/CLAUDE.md`, `platform/README.md` |
| `tools/` | `setup.mjs`, `dev.mjs`, and the Vidya app build |
| `deploy/` | Docker images and Compose file for production — see [DEPLOYMENT.md](DEPLOYMENT.md) |
| `Ai-Product/` | Separate Python demo backends (Vaani voice, proctoring); not part of `npm run dev` |

## Run it on a new computer

Needs **Node 24+**, **Python 3.10+**, and **PostgreSQL 17 with pgvector** (Windows: the EDB installer with the pgvector extension; Linux: `postgresql-17` and `postgresql-17-pgvector`). If PostgreSQL is not in its default folder, set `PG_BIN` to its `bin` folder.

```bash
npm install          # every workspace: website, server and platform
npm run setup        # creates .env, the local database (platform/.data/pg), migrations, maths solver, demo data, AI routing
npm run dev          # database, maths solver, Tutor API, worker, website + Vidya gateway, contact server
```

Open http://localhost:5173 and Vidya at http://localhost:5173/ai-tutor-agent. `Ctrl+C` stops everything, including the database.

Before `npm run setup`, put `GROQ_API_KEY` in `.env` (setup creates `.env` from `.env.example` on the first run, so run it, fill the key in and run it again). Vidya's AI routes to Groq only after you switch on Zero Data Retention for your Groq organisation and set `GROQ_ZERO_DATA_RETENTION=confirmed`. `npm run setup` never resets or overwrites an existing database.

| Command | Does |
|---|---|
| `npm run build` | Vidya app + type-check + website production build into `dist/` |
| `npm test` | gateway tests and the platform's full suite (needs the database running: `npm run db:up -w ekbharat-platform`) |
| `npm run test:unit` | tests that need no database |
| `npm run check` | type-check, lint, module boundaries and all tests |
| `npm run migrate` | apply new database migrations |

Ports: website 5173, Vidya gateway 5510, Tutor API 8081, worker health 8082, maths solver 8091, contact 5501, database 54329.

Settings live in one file, `.env` (documented in `.env.example`; never committed). `PLATFORM_MASTER_KEY` encrypts stored data: back it up and never change it for an existing database.

## Before going live

Edit `src/lib/config.ts`:

- `formEndpoint` — a POST URL that accepts JSON. Until it is set, the Build With Us and Contact forms finish in the browser and offer copy/download instead of claiming to send.
- `contactEmail` — shown on the Contact page when set.
- `social` — footer links appear only for the profiles you fill in.

The site is a client-side SPA, so the host must rewrite unknown paths to `index.html`.

## Illustrative content

These are demonstrations, labelled as such on the page, and need real data before commercial use:

- GPU tier names, VRAM and availability (hourly USD prices are real; Flagship is quoted on request) — `src/components/gpu/GpuCatalogue.tsx`
- Model routing decisions and provider names ("Hosted provider A/B/C") — `src/components/orchestration/ModelRouter.tsx`
- Workflow Studio runs are simulated in the browser — `src/components/workflow-studio/`
- The developer code sample — `src/pages/Developers.tsx`

## Where things live

| Area | Path |
| --- | --- |
| Design tokens, motion helpers | `src/styles/index.css` |
| Architecture layer content | `src/lib/layers.ts` |
| Industries & use cases | `src/lib/content.ts` |
| Hero 3D scene | `src/components/hero/heroScene.ts` |
| Layered architecture (signature) | `src/components/architecture/` |
| Workflow Studio demo & workflows | `src/components/workflow-studio/` |
| Brief composer rules | `src/lib/brief.ts` |
| Routes | `src/router.tsx` |

## Design system (v2 — semi-light)

- **Tokens** live in `src/styles/index.css`. The default theme is semi-light (blue-grey page, off-white/white surfaces, navy text). Add `surface-dark` to a section to re-scope the same tokens to deep navy; `surface-light` forces the light set (used by the Workflow Studio shell inside the navy band).
- **Type:** Manrope (UI and headings), Instrument Serif (accent words only), IBM Plex Mono (technical data only).
- **Radius scale:** 6px controls · 8px buttons · 10–12px cards · 14–16px large containers. Pills only for chips.
- **Buttons:** `src/components/ui/Button.tsx` — primary, secondary, tertiary, destructive, icon; supports `loading`.
- **Brand:** `src/components/ui/Logo.tsx` (Ek भारत.AI symbol — a "B" built from three compute strata with network nodes; `tone` light | dark | mono, `compact`) and `BrandMark.tsx` (extruded wordmark; `extrude` prop lets scroll drive the depth).
- **Product visuals:** `src/components/visuals/` — isometric SVG scenes per product (workflow, agents, router, gpu, custom, enterprise), reused in the home product explorer and inner-page headers.
- **Palette:** mid-tone misty blue-grey page (`#dce6eb`), petrol/teal/ice accents, champagne highlights; `deep-blend` sections fade in and out of navy.
