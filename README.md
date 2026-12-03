# Styloom

**An AI stylist for the clothes you already own.** Photograph a piece and Styloom catalogues it: category, colours, season, occasion and dressiness, tuned for Indian wardrobes (kurtas next to jeans, monsoon as a season).

> Status: **Stage 1 of 4.** Accounts, the wardrobe and AI tagging work today. Outfit ideas, photo feedback and planning come next (see [Roadmap](#roadmap)).

## Features

- **Accounts:** email and password sign-up and sign-in, with sessions in an httpOnly cookie.
- **Wardrobe:** add, edit and delete pieces with a photo; filter by category; instant search across name, colour, brand and occasion.
- **AI tagging:** Google Gemini suggests the details from a photo. You review them before anything is saved, and the app records whether you kept the AI's tags unchanged.
- **Private photos:** photos are served only through an owner-checked API route, never from public URLs.

## Tech stack

| Layer | Technology |
|---|---|
| Web app | React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS v4 |
| API | Node.js, Express 5, TypeScript, Zod |
| Database | MongoDB with Mongoose |
| AI | Google Gemini (`@google/genai`) with JSON-schema structured output |
| Testing | Vitest, Supertest, mongodb-memory-server |
| Quality | ESLint (typescript-eslint, react-hooks), strict TypeScript |

## How it works

```
React app ──(/api, same origin, session cookie)──▶ Express API ──▶ MongoDB
                                                       │
                                                       ├─▶ Gemini (structured JSON)
                                                       └─▶ Image store (disk; swappable)
```

Design decisions worth knowing:

- **One schema, two jobs.** Each AI answer's shape is a Zod schema. It is converted to JSON Schema to constrain Gemini's output, and the same schema validates the answer that comes back, so a malformed answer is rejected instead of saved (`server/src/services/ai.ts`).
- **Retries only where they help.** Gemini errors 429/5xx are retried with exponential backoff. A 400 (bad input) is not retried.
- **Uploads are checked by content.** File types are detected from the bytes, so a script renamed to `.png` is rejected (`server/src/middleware/upload.ts`). A photo stored for an item that then fails to save is deleted again.
- **Auth hardening.** bcrypt (cost 12). An unknown email is still compared against a dummy hash, so response times don't reveal which emails have accounts. Sign-in is rate-limited per IP, and AI calls per user.
- **Ownership on every query.** Every wardrobe query filters by the signed-in user. Another user's item returns 404, not 403, so its existence isn't revealed.

## Getting started

Prerequisites: Node.js 20+ and MongoDB running locally (or a MongoDB Atlas connection string).

```bash
npm install                                # installs both workspaces
cp server/.env.example server/.env         # then add your GEMINI_API_KEY
npm run dev                                # API on :4000, web app on :5173
```

Open http://localhost:5173. Without a Gemini key, everything works except AI tagging, which says it isn't set up.

To run on other ports: `PORT=4100 npm run dev -w server`, then `PORT=5180 API_URL=http://localhost:4100 npm run dev -w client`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and web app with hot reload |
| `npm test` | API integration tests (in-memory MongoDB, fake Gemini) |
| `npm run lint` | Type-check the API, type-check and lint the web app |
| `npm run build` | Production builds of both |

## Project layout

```
server/
  src/
    app.ts              Express app (dependencies injectable for tests)
    config/env.ts       validated environment variables
    routes/             auth, wardrobe
    services/           ai (Gemini), tagger, image-store
    middleware/         auth, errors, rate limits, uploads
    models/             User, Garment
  test/                 integration tests
client/
  src/
    components/ui/      design-system components (Button, Field, Dialog, states)
    features/wardrobe/  wardrobe grid, editor, data hooks
    pages/              Landing, AuthPage, Wardrobe, NotFound
    index.css           design tokens (colours, type, radius, shadows)
```

## Roadmap

1. **Foundation:** accounts, wardrobe, AI tagging *(done)*
2. **Outfits:** outfit generator from your own pieces, weather-aware suggestions, stylist chat
3. **Photo AI:** outfit feedback, personal colour palette, virtual try-on
4. **Planning:** outfit calendar with wear tracking, wardrobe insights, budget shopping planner
