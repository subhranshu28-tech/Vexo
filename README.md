# Vexo — Video Downloader

**A self-hosted video downloader with a React/Vite frontend and a Node/Express backend powered by `yt-dlp`.**

![Node](https://img.shields.io/badge/node-20%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/vite-8-646CFF?logo=vite&logoColor=white)
![yt-dlp](https://img.shields.io/badge/backend-yt--dlp-FF0000)

Paste a supported URL, preview its metadata, choose a format, and download it with live progress. Vexo supports anything `yt-dlp` can extract, plus a dedicated resolver for Terabox links. Files are stored on the server and cleaned up automatically after 24 hours.

> **Use responsibly.** Download only content you own or have permission to save, and follow the terms of service of the sites you use. Vexo is a self-hosted tool, not a public downloading service.

## Features

- Paste-and-extract flow with title, thumbnail, duration, uploader, and view counts
- Format choices for best quality, MP4, merged video+audio, and audio-only MP3 (when `ffmpeg` is available)
- Background download jobs with progress, speed, and ETA polling
- Download history persisted to `server/data/history.json`
- One-click re-download and history deletion
- Terabox support through a public resolver
- Automatic deletion of download folders older than 24 hours
- Responsive dark UI built with React 19, Vite, Tailwind, and `recharts`
- Server serves the built client from `client/dist` in production

## Requirements

- **Node.js 20+** and **pnpm**
- **`yt-dlp`** on `PATH`
- **`deno`** on `PATH` (the server passes `--js-runtimes deno`)
- **`ffmpeg`** (optional, enables merging and MP3 extraction)
- **`curl_cffi`** (optional, needed by `yt-dlp` for browser impersonation)

Check the core tools:

```bash
node --version
pnpm --version
yt-dlp --version
deno --version
ffmpeg -version   # optional
```

## Quick start

### 1. Start the API

```bash
cd server
pnpm install
pnpm dev
# Server listening on http://0.0.0.0:3001
```

`pnpm start` runs the same entry point without the dev alias.

### 2. Start the client

In a second terminal:

```bash
cd client
pnpm install
pnpm dev
# Vite prints the local URL (usually http://localhost:5173)
```

The Vite dev server proxies `/api` to port `3001`.

### 3. Production build

```bash
cd client
pnpm build
cd ../server
pnpm start
```

When `client/dist` exists, Express serves it and falls back to `index.html` for non-API routes.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health plus `ffmpeg` availability |
| `POST` | `/api/extract` | Extract metadata and format options from `{ "url" }` |
| `POST` | `/api/download` | Start a job from `{ "url", "format", "title" }`; returns `{ jobId }` |
| `GET` | `/api/jobs/:id` | Poll job status, progress, speed, ETA, and errors |
| `GET` | `/api/file/:id` | Download the finished file |
| `GET` | `/api/history` | List the last 200 completed items |
| `DELETE` | `/api/history/:id` | Remove a history entry and its files |

Example:

```bash
curl -X POST http://localhost:3001/api/extract \
  -H 'content-type: application/json' \
  -d '{"url":"https://www.youtube.com/watch?v=..."}'
```

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | API port |
| `HOST` | `0.0.0.0` | Bind address |

On the client, `VITE_API_BASE` sets the backend origin for split deployments (for example a Vercel frontend with a Render API).

## Project layout

```
Vexo/
├── client/
│   ├── src/App.tsx        # Single-page UI and API calls
│   ├── src/index.css
│   └── vite.config.ts     # Dev proxy for /api
├── server/
│   ├── src/index.js       # Express routes, yt-dlp runner, job map, history
│   └── data/              # downloads/ and history.json (gitignored)
├── Dockerfile
├── render.yaml
├── vercel.json
├── deploy-oracle.sh
└── DEPLOY.md
```

## Deployment

The backend must run somewhere that allows long-lived processes and native binaries — Vercel serverless functions cannot run `yt-dlp`/`ffmpeg`.

- **Oracle Cloud (always free):** `sudo bash deploy-oracle.sh`, then see `DEPLOY.md`.
- **Render:** use the included `render.yaml` or Dockerfile.
- **Vercel (frontend only):** build with `cd client && pnpm install && pnpm build`, output `client/dist`, and set `VITE_API_BASE` to the backend URL.

## Notes and limitations

- **Jobs live in memory.** A server restart loses in-progress job status; finished files remain on disk until cleanup.
- **No authentication or rate limiting.** Do not expose the API publicly without adding both.
- **CORS is open** (`cors()` with defaults), which is convenient locally but not a production security posture.
- **Terabox relies on a third-party resolver** and can break without notice.
- **Cleanup runs hourly** and removes download directories older than 24 hours; history entries may outlive the files.
- **`ffmpeg` is optional.** Without it, Vexo offers only formats that do not need merging or audio extraction.
- **Respect copyright and platform terms.** You are responsible for what you download.

## License

No license file is included in this repository. Contact the author before redistributing the code.
