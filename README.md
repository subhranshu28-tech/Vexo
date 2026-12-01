# Vexo — Video Downloader

A free online video downloader (PWA-style) built with React/Vite (client) + Node/Express (server), powered by `yt-dlp`.

## Supported platforms
Instagram, TikTok, Facebook, X (Twitter), Terabox, Pinterest, Reddit, YouTube and anything else `yt-dlp` supports.

## Run locally

### Server
```bash
cd server
pnpm install
node src/index.js   # http://localhost:3001
```
Requires `yt-dlp` (and optionally `deno`, `ffmpeg`, `curl_cffi`) on PATH. The server serves the built client from `../client/dist` if present.

### Client (dev)
```bash
cd client
pnpm install
pnpm dev   # http://localhost:5173 (proxies /api to 3001)
```

### Production build
```bash
cd client && pnpm build
# then run server; it serves client/dist
```

## Deploy (permanent, free)

### Oracle Cloud (always free, recommended)
```bash
curl -fsSL https://raw.githubusercontent.com/subhranshu28-tech/Vexo/main/deploy-oracle.sh | sudo bash
```
See `DEPLOY.md` and `deploy-oracle.sh`.

### Render (free, sleeps)
Use the included `render.yaml` / `Dockerfile`, or click: https://render.com/deploy?repo=https://github.com/subhranshu28-tech/Vexo

### Vercel (frontend only)
Deploy the React frontend to Vercel (free, permanent, global CDN):
1. Import the repo in Vercel.
2. Set **Build Command**: `cd client && pnpm install && pnpm build`, **Output Directory**: `client/dist`.
3. Set env var `VITE_API_BASE` to your backend URL (e.g. the Render/Oracle URL).
4. Deploy.

> The backend (Express/yt-dlp) must be hosted separately (Render/Oracle/Fly.io) — Vercel serverless functions don't support yt-dlp/ffmpeg.
- Downloaded files are stored in `server/data/downloads/<jobId>` and auto-deleted after 24h.
- Terabox uses a public resolver and may be unreliable depending on network/region.
- ffmpeg is optional; without it, downloads use pre-merged formats.
