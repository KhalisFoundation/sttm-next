#
# Build-time configuration. Every value below arrives as a `--build-arg` from
# the GitHub Actions workflows in .github/workflows (see `buildArguments:` on
# the azure/container-apps-deploy-action step):
#
#   NPM_TOKEN                 auth for the private @khalisfoundation packages
#   NODE_ENV                  development | production
#   APP_ENV                   `dev` from the dev workflow only (unset in prod);
#                             read at request time — runner stage only
#   BANIDB_API                BaniDB v2 base URL; next.config.js derives every
#                             BaniDB endpoint from it and inlines them into the
#                             bundle at build time — builder stage only
#   KHALIS_USER_STORE_API     \
#   KHALIS_AI_API              | inlined into the bundle at build time by
#   KHALIS_AI_ORIGIN          /  next.config.js `env` — see note on the runner
#   AUDIO_TRANSCRIPTION_URL   \  read at request time by app/api/transcribe —
#   AUDIO_TRANSCRIPTION_KEY   /  needed in the runner stage, not the build
#   QUOTA_INTERNAL_SECRET     shared secret for anonymous quota — server-only,
#                             never inlined; needed in BOTH stages because the
#                             prebuild/prestart env check requires it in prod
#   NEXT_PUBLIC_TERM_ANNOTATIONS
#                             `true` turns on the phrase underlines on the
#                             shabad page; inlined into the bundle at build
#                             time — builder stage only. Defaults to false.

# ---- deps: install this app's node_modules ----
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
ARG NPM_TOKEN

RUN npm install --legacy-peer-deps

# ---- builder: compile the Next.js app ----
FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NODE_ENV=production
ARG BANIDB_API
ARG KHALIS_USER_STORE_API
ARG KHALIS_AI_API
ARG KHALIS_AI_ORIGIN
ARG AUDIO_TRANSCRIPTION_URL
ARG AUDIO_TRANSCRIPTION_KEY
ARG QUOTA_INTERNAL_SECRET
ARG NEXT_PUBLIC_GA_ID
ARG NEXT_PUBLIC_TERM_ANNOTATIONS=false
ENV NODE_ENV=$NODE_ENV \
    BANIDB_API=$BANIDB_API \
    KHALIS_USER_STORE_API=$KHALIS_USER_STORE_API \
    KHALIS_AI_API=$KHALIS_AI_API \
    KHALIS_AI_ORIGIN=$KHALIS_AI_ORIGIN \
    AUDIO_TRANSCRIPTION_URL=$AUDIO_TRANSCRIPTION_URL \
    AUDIO_TRANSCRIPTION_KEY=$AUDIO_TRANSCRIPTION_KEY \
    QUOTA_INTERNAL_SECRET=$QUOTA_INTERNAL_SECRET \
    NEXT_PUBLIC_GA_ID=$NEXT_PUBLIC_GA_ID \
    NEXT_PUBLIC_TERM_ANNOTATIONS=$NEXT_PUBLIC_TERM_ANNOTATIONS

RUN npm run build

# ---- runner: slim production image ----
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ARG NODE_ENV=production
ARG KHALIS_USER_STORE_API
ARG KHALIS_AI_API
ARG KHALIS_AI_ORIGIN
ARG AUDIO_TRANSCRIPTION_URL
ARG AUDIO_TRANSCRIPTION_KEY
ARG QUOTA_INTERNAL_SECRET
ARG APP_ENV
ENV NODE_ENV=$NODE_ENV \
    KHALIS_USER_STORE_API=$KHALIS_USER_STORE_API \
    KHALIS_AI_API=$KHALIS_AI_API \
    KHALIS_AI_ORIGIN=$KHALIS_AI_ORIGIN \
    AUDIO_TRANSCRIPTION_URL=$AUDIO_TRANSCRIPTION_URL \
    AUDIO_TRANSCRIPTION_KEY=$AUDIO_TRANSCRIPTION_KEY \
    QUOTA_INTERNAL_SECRET=$QUOTA_INTERNAL_SECRET \
    APP_ENV=$APP_ENV
ENV PORT=8080

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.js ./next.config.js
# `npm start` fires the prestart hook (scripts/validate-env.mts), which imports
# src/config/*.mts — both must exist in the runner or the container won't boot.
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/src/config ./src/config

EXPOSE 8080

CMD ["npm", "start"]
