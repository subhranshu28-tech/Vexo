# Vexo — Docker image
FROM node:22-bookworm-slim AS base

# System dependencies: python (yt-dlp), ffmpeg (merging/MP3), curl/unzip (deno)
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
       python3 python3-pip ffmpeg curl unzip ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Deno (required by yt-dlp for YouTube JS challenges)
RUN curl -fsSL https://deno.land/install.sh | sh
ENV DENO_INSTALL="/root/.deno"
ENV PATH="${DENO_INSTALL}/bin:${PATH}"

# yt-dlp + curl_cffi (impersonation for blocked sites)
RUN pip3 install --break-system-packages --no-cache-dir yt-dlp curl_cffi

WORKDIR /app

# Install & build client
COPY client/package.json client/pnpm-lock.yaml ./client/
RUN cd client && npm install
COPY client/ ./client/
RUN cd client && npm run build

# Install server deps
COPY server/package.json server/pnpm-lock.yaml ./server/
RUN cd server && npm install
COPY server/ ./server/

# Runtime
ENV PORT=10000
ENV HOST=0.0.0.0
EXPOSE 10000

# Clean test data
RUN rm -rf /app/server/data/downloads /app/server/data/history.json

CMD ["node", "server/src/index.js"]
