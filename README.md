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

## Notes
- Downloaded files are stored in `server/data/downloads/<jobId>` and auto-deleted after 24h.
- Terabox uses a public resolver and may be unreliable depending on network/region.
- ffmpeg is optional; without it, downloads use pre-merged formats.
