import express from 'express';
import cors from 'cors';
import { nanoid } from 'nanoid';
import { spawn } from 'child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const DOWNLOADS_DIR = path.join(DATA_DIR, 'downloads');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');

fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';

// ffmpeg availability
let FFMPEG = false;
try {
  const { execSync } = await import('node:child_process');
  execSync('which ffmpeg', { stdio: 'ignore' });
  FFMPEG = true;
} catch {
  FFMPEG = false;
}
console.log('ffmpeg available:', FFMPEG);

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// in-memory jobs
const jobs = new Map();
let history = [];
try {
  if (fs.existsSync(HISTORY_FILE)) history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
} catch { history = []; }

function saveHistory() {
  try { fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2)); } catch {}
}

function runYtDlp(args, onLine) {
  return new Promise((resolve) => {
    const proc = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const handle = (chunk, isErr) => {
      const text = chunk.toString();
      if (isErr) stderr += text; else stdout += text;
      text.split(/\r?\n/).forEach((line) => { if (line.trim() && onLine) onLine(line); });
    };
    proc.stdout.on('data', (c) => handle(c, false));
    proc.stderr.on('data', (c) => handle(c, true));
    proc.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
    proc.on('error', (e) => resolve({ code: 1, stdout, stderr: String(e) }));
  });
}

function isTerabox(url) {
  try {
    const u = new URL(url);
    return /terabox|1024tera|teraboxapp|freeterabox/i.test(u.hostname);
  } catch { return false; }
}

async function resolveTerabox(url) {
  const apiUrl = 'https://terabox-worker.robinkumarshakya103.workers.dev/api?url=' + encodeURIComponent(url);
  const r = await fetch(apiUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error('Terabox resolver HTTP ' + r.status);
  const data = await r.json();
  if (!data.success || !Array.isArray(data.files) || data.files.length === 0) {
    throw new Error(data.error || 'Terabox resolution failed');
  }
  const f = data.files[0];
  return {
    title: f.file_name || 'terabox-file',
    size: f.size || '',
    downloadUrl: f.download_url || f.original_download_url,
    streamingUrl: f.streaming_url,
  };
}
function isValidUrl(s) {
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; }
}
function fmtBytes(b) {
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + ' MB';
  return (b / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}

// cleanup old downloads
function cleanupOld() {
  try {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000;
    for (const name of fs.readdirSync(DOWNLOADS_DIR)) {
      const dir = path.join(DOWNLOADS_DIR, name);
      const st = fs.statSync(dir);
      if (st.isDirectory() && now - st.mtimeMs > maxAge) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  } catch {}
}
cleanupOld();
setInterval(cleanupOld, 60 * 60 * 1000);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ffmpeg: FFMPEG, ytDlp: true });
});

app.post('/api/extract', async (req, res) => {
  const { url } = req.body || {};
  if (!url || !isValidUrl(url)) return res.status(400).json({ error: 'Invalid URL' });
  try {
    if (isTerabox(url)) {
      const t = await resolveTerabox(url);
      return res.json({
        url,
        id: 'terabox',
        title: t.title,
        thumbnail: null,
        duration: null,
        uploader: null,
        view_count: null,
        like_count: null,
        platform: 'Terabox',
        webpage_url: url,
        filesize: null,
        options: [{ id: 'direct', label: 'Download (direct)', format: 'direct' }],
        ffmpeg: FFMPEG,
        terabox: true,
        directUrl: t.downloadUrl,
      });
    }
    const { code, stdout, stderr } = await runYtDlp(['--js-runtimes', 'deno', '--impersonate', 'chrome', '-J', '--no-download', '--no-playlist', '--no-warnings', url]);
    if (code !== 0) return res.status(500).json({ error: stderr || 'Extraction failed' });
    // yt-dlp may print multiple JSON objects for some; take first complete
    let info;
    try { info = JSON.parse(stdout); }
    catch {
      const firstLine = stdout.trim().split(/\n/).find((l) => l.trim().startsWith('{'));
      info = JSON.parse(firstLine);
    }
    const formats = Array.isArray(info.formats) ? info.formats : [];
    // build curated options
    const options = [
      { id: 'best', label: 'Best quality (auto)', format: 'best' },
      { id: 'mp4', label: 'Best MP4 (compatible)', format: 'best[ext=mp4]/best' },
    ];
    if (FFMPEG) {
      options.push({ id: 'bestvideo+audio', label: 'Best video + audio (merged)', format: 'bestvideo+bestaudio/best' });
      options.push({ id: 'audio', label: 'Audio only (MP3)', format: 'bestaudio' });
    } else {
      options.push({ id: 'audio', label: 'Audio only (original)', format: 'bestaudio' });
    }
    // estimate size from best format
    const bestFmt = formats.find((f) => f.format_id === info.format_id) || formats[formats.length - 1];
    const filesize = info.filesize || info.filesize_approx || bestFmt?.filesize || bestFmt?.filesize_approx || null;

    res.json({
      url,
      id: info.id,
      title: info.title || 'Untitled',
      thumbnail: info.thumbnail || (Array.isArray(info.thumbnails) ? info.thumbnails.slice(-1)[0]?.url : null),
      duration: info.duration,
      uploader: info.uploader || info.channel || info.creator,
      view_count: info.view_count,
      like_count: info.like_count,
      platform: info.extractor_key || info.extractor || 'Unknown',
      webpage_url: info.webpage_url || url,
      filesize,
      options,
      ffmpeg: FFMPEG,
    });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.post('/api/download', (req, res) => {
  const { url, format = 'best', title } = req.body || {};
  if (!url || !isValidUrl(url)) return res.status(400).json({ error: 'Invalid URL' });
  const jobId = nanoid(10);
  const job = {
    id: jobId,
    url,
    format,
    title: title || null,
    status: 'queued',
    progress: 0,
    speed: '',
    eta: '',
    filename: null,
    error: null,
    createdAt: Date.now(),
  };
  jobs.set(jobId, job);
  const outDir = path.join(DOWNLOADS_DIR, jobId);
  fs.mkdirSync(outDir, { recursive: true });

  // run async
  (async () => {
    job.status = 'downloading';
    if (isTerabox(url)) {
      try {
        const t = await resolveTerabox(url);
        const safeName = (t.title || 'terabox-file').replace(/[\\/:*?"<>|]/g, '_');
        const target = path.join(outDir, safeName);
        const r = await fetch(t.downloadUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (!r.ok) throw new Error('Terabox download HTTP ' + r.status);
        const total = Number(r.headers.get('content-length')) || 0;
        const reader = r.body.getReader();
        const ws = fs.createWriteStream(target);
        let received = 0;
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          ws.write(value);
          received += value.length;
          if (total) job.progress = (received / total) * 100;
          job.speed = total ? fmtBytes(received) + ' / ' + fmtBytes(total) : fmtBytes(received);
        }
        ws.end();
        await new Promise((resolve, reject) => { ws.on('finish', resolve); ws.on('error', reject); });
        job.filename = path.basename(target);
        job.filesize = received;
        job.progress = 100;
        job.status = 'done';
        history.unshift({ id: jobId, url, title: t.title, filename: job.filename, size: received, createdAt: job.createdAt, status: 'done' });
        history = history.slice(0, 200);
        saveHistory();
      } catch (e) {
        job.status = 'error';
        job.error = String(e);
      }
      return;
    }
    const args = ['--js-runtimes', 'deno', '--impersonate', 'chrome', '--no-playlist', '--newline', '-o', path.join(outDir, '%(title)s.%(ext)s'), '-f', format, url];
    // audio extraction needs ffmpeg
    if (format === 'bestaudio' && FFMPEG) {
      // insert extract-audio flags before url
      args.splice(-1, 0, '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0');
    }
    if (FFMPEG) args.splice(-1, 0, '--merge-output-format', 'mp4');

    const { code, stdout, stderr } = await runYtDlp(args, (line) => {
      const m = line.match(/\[download\]\s+([\d.]+)%/);
      if (m) job.progress = parseFloat(m[1]);
      const sp = line.match(/at\s+([\d.]+\s*\w+\/s)/);
      if (sp) job.speed = sp[1];
      const et = line.match(/ETA\s+(\S+)/);
      if (et) job.eta = et[1];
      if (line.includes('[Merger]') || line.includes('[ExtractAudio]')) job.progress = Math.max(job.progress, 95);
    });

    if (code !== 0) {
      job.status = 'error';
      job.error = (stderr || stdout || 'Download failed').slice(-500);
      return;
    }
    // find file
    const files = fs.readdirSync(outDir).filter((f) => !f.endsWith('.part') && !f.endsWith('.ytdl'));
    if (files.length === 0) { job.status = 'error'; job.error = 'No output file'; return; }
    // pick largest
    let pick = files[0];
    let maxSize = 0;
    for (const f of files) {
      const s = fs.statSync(path.join(outDir, f)).size;
      if (s > maxSize) { maxSize = s; pick = f; }
    }
    job.filename = pick;
    job.filesize = maxSize;
    job.progress = 100;
    job.status = 'done';
    // history
    history.unshift({ id: jobId, url, title: job.title || pick, filename: pick, size: maxSize, createdAt: job.createdAt, status: 'done' });
    history = history.slice(0, 200);
    saveHistory();
  })().catch((e) => { job.status = 'error'; job.error = String(e); });

  res.json({ jobId });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Not found' });
  res.json({ ...job });
});

app.get('/api/file/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'done' || !job.filename) return res.status(404).json({ error: 'Not ready' });
  const filePath = path.join(DOWNLOADS_DIR, job.id, job.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing' });
  res.download(filePath, job.filename);
});

app.get('/api/history', (_req, res) => {
  res.json({ items: history });
});

app.delete('/api/history/:id', (req, res) => {
  history = history.filter((h) => h.id !== req.params.id);
  saveHistory();
  // remove files
  const dir = path.join(DOWNLOADS_DIR, req.params.id);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  jobs.delete(req.params.id);
  res.json({ ok: true });
});

// serve built client if present
const CLIENT_DIST = path.resolve(ROOT, '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
