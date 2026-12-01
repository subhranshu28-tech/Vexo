# Permanent Free Deployment (Best Option)

For an app that needs `yt-dlp`, `deno`, `ffmpeg`, the best **permanent free** host is **Hugging Face Spaces (Docker)**:
free, no sleep, supports system dependencies.

## Hugging Face Spaces (recommended)

1. Create a free account at https://huggingface.co
2. New Space → **Docker** SDK → Public (or Private).
3. Clone the Space repo locally:
   ```bash
   git clone https://huggingface.co/spaces/<your-username>/vexo
   ```
4. Copy this project's files into the Space repo (or add the Space as a remote and push):
   ```bash
   cd video-downloader
   git remote add hf https://huggingface.co/spaces/<your-username>/vexo
   ```
5. The Space's root `README.md` must start with YAML frontmatter. Add this to the top of `README.md`:
   ```yaml
   ---
   title: Vexo
   emoji: 📥
   colorFrom: blue
   colorTo: indigo
   sdk: docker
   app_port: 7860
   ---
   ```
6. Set the port to 7860 (HF default) by changing `PORT` in `Dockerfile` (`ENV PORT=7860`) and `EXPOSE 7860`.
7. Push:
   ```bash
   git push hf main
   ```
8. HF builds the Docker image and serves at `https://<your-username>-vexo.hf.space`.

## Oracle Cloud (always free VM) — recommended for permanent always-on
1. Create a free Oracle Cloud account: https://www.oracle.com/cloud/free/
2. Create an **Always Free** VM: Ampere A1 (ARM) or AMD Micro, Ubuntu 22.04/24.04.
   - Add an ingress rule for TCP 80 (and 443) in the VCN security list.
3. SSH into the VM and run:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/subhranshu28-tech/Vexo/main/deploy-oracle.sh | sudo bash
   ```
   (Or download the script from the repo and run it.)
4. App is live at `http://<vm-public-ip>/`.
5. (Optional) Point a domain + add Caddy/Nginx for HTTPS.

The script installs Docker, clones the repo, builds the image, and runs it on port 80 with auto-restart.

## Render (alternative, sleeps on free tier)

Use the included `render.yaml` (see previous instructions).

## Notes
- Free CPU tier on HF is 2 vCPU / 16GB RAM, more than enough.
- Spaces may pause after long inactivity on free tier? CPU basic spaces stay running; only "sleeping" on zero-traffic for some tiers. For guaranteed uptime, keep traffic or upgrade.
- For a truly always-on free VM, consider Oracle Cloud Free Tier (manual setup).
