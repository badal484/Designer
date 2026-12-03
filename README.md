# Styloom

**An AI stylist for the clothes you already own.** Photograph your clothes, and Styloom catalogues them, builds outfits for the day and the weather, plans your week, and shows what you actually wear. It is tuned for Indian wardrobes: kurtas sit next to jeans, monsoon is a season, and prices are in rupees.

## Features

| Area | What it does |
|---|---|
| **Wardrobe** | Add pieces with a photo. Gemini suggests the category, colours, pattern, season, occasion and dressiness, and you review them before saving. Filter, search, and record the price you paid. |
| **Outfits** | Outfit ideas made only from your own pieces, for an occasion and your city's live weather. Every suggestion is checked against outfit rules, repeats are skipped, and "Show different looks" never repeats a combination. Save and favourite looks. |
| **Planner** | A weekly calendar of outfits. "Mark worn" counts a wear for every piece. The flag flips atomically, so a double click or two tabs can't count the same day twice. |
| **Insights** | Utilisation, wears, wardrobe value, a breakdown by category and colour, your most-worn pieces, pieces never worn after 30 days, and cost per wear. One MongoDB aggregation computes it all. |
| **Stylist chat** | A chat that knows your wardrobe, your city's weather and your colour palette. Conversations are saved. |
| **Studio** | *Outfit check*: scored, kind feedback on a photo of what you're wearing. *Colour palette*: your colour season, undertone and swatches, from a selfie. *Try on*: an AI preview of you wearing a piece from your wardrobe. Studio photos are never stored. |
| **Shopping planner** | Give a budget and goal, and get a prioritised list that fills real gaps, with links to Myntra, AJIO and Amazon searches. The server, not the AI, keeps the list within budget. |
| **Account** | Edit your profile and city, download all your data as JSON, or delete your account and everything in it. |

## Tech stack

| Layer | Technology |
|---|---|
| Web app | React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS v4 |
| API | Node.js, Express 5, TypeScript, Zod |
| Database | MongoDB with Mongoose; photos in GridFS |
| AI | Google Gemini (`@google/genai`): structured JSON output, chat and image generation |
| Weather | Open-Meteo (free, no key) |
| Testing | Vitest, Supertest, mongodb-memory-server (46 tests) |
| Hosting | Vercel (static web app + one serverless function) and MongoDB Atlas |

## How it works

```
React app ──(/api, same origin, session cookie)──▶ Express API ──▶ MongoDB (data + GridFS photos)
                                                       │
                                                       ├─▶ Gemini (structured JSON, chat, images)
                                                       └─▶ Open-Meteo (weather, cached 15 min)
```

Design decisions worth knowing:

- **One schema, two jobs.** Each AI answer's shape is a Zod schema. It is converted to JSON Schema to constrain Gemini, and the same schema validates the answer that comes back. For outfits, the schema allows only the IDs of the user's own pieces, so the model can't invent clothes (`server/src/services/stylist.ts`).
- **The server has the last word.** Outfit rules (`outfit-rules.ts`) and the shopping budget are enforced in code after the AI answers, not just requested in the prompt.
- **Race-safe wear counting.** "Worn" is a conditional update, `{worn: false} → {worn: true}`. Only the request that actually flips it increments wear counts (`routes/planner.ts`, with a concurrency test).
- **Retries only where they help.** Gemini 429/5xx errors are retried with exponential backoff. A 400 or an exhausted quota is not retried.
- **Uploads are checked by content.** File types are detected from the bytes, not the name. Large phone photos are shrunk in the browser (longest edge 1600 px), which also strips location data and keeps uploads under the host's body limit.
- **Privacy.** Photos are served only through an owner-checked route, never a public URL. Studio photos are analysed and discarded. Every query filters by the signed-in user, and another user's item returns 404 rather than revealing that it exists.
- **Auth hardening.** bcrypt (cost 12). An unknown email is still compared against a dummy hash, so response times don't reveal which emails have accounts. Sign-in, AI calls and the API as a whole are rate-limited.

## Run it locally

Prerequisites: Node.js 20+, and MongoDB running locally or a MongoDB Atlas connection string.

```bash
npm install                                # installs both workspaces
cp server/.env.example server/.env         # then fill it in (see below)
npm run dev                                # API on :4000, web app on :5173
```

Open http://localhost:5173. Without a Gemini key, everything works except the AI features, which say they aren't set up.

To use other ports: `PORT=4100 npm run dev -w server`, then `PORT=5180 API_URL=http://localhost:4100 npm run dev -w client`.

## Deploy to Vercel (free tier)

The web app is served as static files, and the whole API runs as one serverless function (`api/index.mjs`). Photos live in MongoDB (GridFS), so no file storage service is needed.

**1. Database: MongoDB Atlas (free M0)**
1. Create a free cluster at https://www.mongodb.com/cloud/atlas.
2. Under *Database Access*, add a database user with a strong password.
3. Under *Network Access*, allow `0.0.0.0/0`. Vercel's servers have no fixed IP addresses.
4. Click *Connect → Drivers* and copy the connection string. Put your password in it and add a database name before the `?`, for example `…mongodb.net/styloom?retryWrites=true&w=majority`.

**2. AI: Gemini API key**
Create a key at https://aistudio.google.com/app/apikey. The free tier covers tagging, outfits and chat. Virtual try-on uses an image model, which may need billing enabled on your Google project.

**3. Deploy**
```bash
npx vercel login
npx vercel            # first deploy: accept the detected settings (vercel.json sets them)
```
Then, in the Vercel dashboard under *Project → Settings → Environment Variables*, add:

| Variable | Value |
|---|---|
| `MONGODB_URI` | your Atlas connection string |
| `JWT_SECRET` | a long random value: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `GEMINI_API_KEY` | your Gemini key |
| `NODE_ENV` | `production` |
| `CLIENT_ORIGIN` | your site's URL, e.g. `https://styloom.vercel.app` |

Finally, `npx vercel --prod`. Vercel prints your live URL. Check `https://<your-url>/api/health`, which should show `"database":"up"`.

Notes: on the Hobby plan a function can run for up to 60 seconds, so a slow virtual try-on can occasionally time out; try again. Requests are capped at 4.5 MB, and the app shrinks photos well below that.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and web app with hot reload |
| `npm test` | API tests (in-memory MongoDB, fake Gemini and weather) |
| `npm run lint` | Type-check the API; type-check and lint the web app |
| `npm run build` | Production builds of both |

## Project layout

```
api/index.mjs           Vercel entry: reuses one MongoDB connection across requests
server/
  src/
    app.ts              Express app (dependencies injectable for tests)
    config/env.ts       validated environment variables
    routes/             auth, wardrobe, outfits, planner, insights, chat, studio, shopping, weather, account
    services/           ai (Gemini), tagger, stylist, studio, shopping, weather, outfit rules, image store
    middleware/         auth, errors, rate limits, uploads
    models/             User, Garment, Outfit, OutfitPlan, Conversation/Message
  test/                 integration and unit tests
client/
  src/
    components/ui/      design-system components (Button, Field, Dialog, states)
    features/           wardrobe, outfits, planner: components and data hooks
    pages/              one file per screen
    lib/                API client, types, photo shrinking, dates
    index.css           design tokens (colours, type, radius, shadows)
```
