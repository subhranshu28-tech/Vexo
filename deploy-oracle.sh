#!/usr/bin/env bash
# Deploy Vexo on an Oracle Cloud Free Tier VM (Ubuntu 22.04/24.04).
# Run as root or with sudo:  sudo bash deploy-oracle.sh
set -euo pipefail

REPO="https://github.com/subhranshu28-tech/Vexo.git"
APP_DIR="/opt/vexo"

echo "==> Updating system"
apt-get update -y
apt-get upgrade -y

echo "==> Installing Docker"
apt-get install -y ca-certificates curl gnupg
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

echo "==> Cloning repo"
if [ -d "$APP_DIR" ]; then
  cd "$APP_DIR" && git pull --ff-only
else
  git clone "$REPO" "$APP_DIR"
fi
cd "$APP_DIR"

echo "==> Building image"
docker build -t vexo:latest .

echo "==> Stopping old container (if any)"
docker rm -f vexo 2>/dev/null || true

echo "==> Running container"
docker run -d --name vexo --restart unless-stopped -p 80:7860 -e PORT=7860 vexo:latest

echo "==> Done. App should be reachable on port 80."
echo "    Open http://<your-vm-public-ip>/"
echo "    (Allow ingress TCP 80 in Oracle Cloud security list + ufw if enabled)"
ufw allow 80/tcp 2>/dev/null || true
