FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends python3 python-is-python3 ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global pnpm@11.25.0

WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile \
    && python scripts/fetch_data.py \
    && python scripts/audit_data.py \
    && pnpm build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "scripts/start-production.mjs"]
