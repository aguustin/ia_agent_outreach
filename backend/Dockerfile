# syntax=docker/dockerfile:1
# Playwright base image incluye Chromium + todas sus dependencias de sistema (Ubuntu Jammy)
FROM mcr.microsoft.com/playwright:v1.44.0-jammy

WORKDIR /app

# curl para el healthcheck del compose
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Dependencias primero — capa cacheada separada del código fuente
COPY package*.json ./
RUN npm ci --only=production

# Solo Chromium (skip Firefox y WebKit)
RUN npx playwright install chromium

# Código fuente
COPY . .

ENV NODE_ENV=production
EXPOSE 3001

CMD ["node", "server.js"]
