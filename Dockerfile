# syntax=docker/dockerfile:1
# Tutor Nani Bharat: the web app in one image. At the repo root: `docker compose up --build`, then
# http://localhost:3000 (README.docker.md).
#
# Without a .env the app runs in no-keys mode: data in memory from content/, every page renders, and each
# feature that needs a key says "key not set". With a filled .env, compose passes the browser's two Supabase values
# in as build args (Next bakes NEXT_PUBLIC_* in at build time) and every key in at run time (env_file).
# No env file ever enters the image: .dockerignore keeps them all out.

ARG NODE_IMAGE=node:24-slim

# ---------- build: install with the lockfile, then the standalone server ----------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

# Packages first, so a code change does not install them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

COPY content content
COPY apps/web apps/web

# Empty: a no-keys build. next/font/google fetches the fonts during this step (the build has network).
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=""
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY} \
    NEXT_OUTPUT=standalone
RUN pnpm --filter web build

# ---------- run: just the traced server, its static files and public/ ----------
FROM ${NODE_IMAGE} AS run
WORKDIR /app
# HOSTNAME: Docker sets it to the container id; the server must listen on every interface.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
