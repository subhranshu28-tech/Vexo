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

## Deploy (Render + Docker)

A `Dockerfile` and `render.yaml` are included. The image installs `yt-dlp`, `deno`, `ffmpeg` and builds the client.

1. Push this repo to GitHub (done).
2. In Render, choose **New → Blueprint** and select `subhranshu28-tech/Vexo`, or **New → Web Service → Docker** pointing at this repo.
3. Render builds the image and exposes the service on port 10000.
4. Health check: `/api/health`.

Free tier sleeps after inactivity; first request may take a few seconds to wake.

- Downloaded files are stored in `server/data/downloads/<jobId>` and auto-deleted after 24h.
- Terabox uses a public resolver and may be unreliable depending on network/region.
- ffmpeg is optional; without it, downloads use pre-merged formats.
