# Deploying SkyClip to Vercel

SkyClip uses a Vite + React frontend (`dist/`) paired with a single Express API entrypoint (`src/server/app.ts`) exported to Vercel via `api/index.ts`.

## 1. Prerequisites

- A [Vercel](https://vercel.com) account
- A Gemini API key (`GEMINI_API_KEY`) from Google AI Studio
- Node.js 20+ and `npm`

## 2. Local Development

```bash
npm install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="your-key"
npm run dev
```

`npm run dev` runs `server.ts`, which mounts Vite middleware alongside the Express API on port `3000`. Never commit `.env` (already ignored in `.gitignore`).

## 3. Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. In Vercel, click **Add New → Project** and import the repository.
3. Verify the build settings (configured automatically by `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Open **Settings → Environment Variables** and add:
   - `GEMINI_API_KEY` = your Gemini API key
5. Click **Deploy**.

### CLI Alternative

```bash
npm i -g vercel
vercel
vercel env add GEMINI_API_KEY
vercel --prod
```

## Notes

- All `/api/*` requests rewrite to `/api/index` (`maxDuration: 300` seconds).
- Audio synthesis runs per beat (`/api/tts/beat`) and per line (`/api/tts/line`) to keep each serverless response well below Vercel's 4.5 MB payload limit.
