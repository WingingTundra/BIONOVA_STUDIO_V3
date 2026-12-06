FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run lint && npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=3000 \
    CERTIFICATE_PYTHON_BIN=/opt/certificates/bin/python \
    PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium python3-venv ca-certificates fonts-dejavu-core tzdata \
    && python3 -m venv /opt/certificates \
    && /opt/certificates/bin/pip install --no-cache-dir playwright==1.60.0 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app /app
# Static assets must remain readable after the entrypoint drops root privileges.
RUN find /app/public /app/dist -type d -exec chmod 755 {} + \
    && find /app/public /app/dist -type f -exec chmod 644 {} +
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=45s CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
ENTRYPOINT ["node", "--import", "tsx", "scripts/docker-entry.ts"]
