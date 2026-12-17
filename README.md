# Nechto

**Дом Независимого Творца** / House of the Independent Creator.

A public art house for independent authors in Belarus. Not a feed and not a marketplace. A person publishes a page, hangs works, gathers them into series, writes for the journal, and can open a studio. Visitors look slowly: one still, a caption, a pause. They can follow an author, leave a comment, like, and report. Curators pair works into dialogues. Moderators and admins handle reports and the house, and those roles are separate from each other.

Russian is the default language (`/`). English is at `/en`.

## What is in the house

- Public profiles with a portrait, directions, works, series, and journal.
- A work page that shows the whole photograph, with likes and views under the comment rule. Profile tiles keep the marks on the image. View counts on a profile grid are visible only to the owner.
- Comments open from a button. The author of a comment can delete it, as can the owner of that work, series, or article, plus a moderator or an admin.
- Follows, notifications, and search.
- Studio pages, a journal, collections, and curator dialogues.
- Staff desks: curation, moderation, and admin. A seeded author can hold more than one of these.
- Register and login with a JWT httpOnly cookie. Password reset mail is JSON locally and SMTP in production.
- Uploads go through `StorageService` onto local disk. The web app never writes files itself.

The web app does not call Nest directly from the browser. It uses `@nechto/api-client`, and the request and response types live in `@nechto/api-contract`.

## Stack

- Node.js **>= 22.18** (`.nvmrc` is `22.18.0`)
- `apps/web` — Next.js 16 (App Router) + React 19 + Tailwind CSS 4 + next-intl + Zod env
- `apps/api` — NestJS 11 + Prisma + Zod env
- `packages/api-contract` and `packages/api-client`
- PostgreSQL 16 and Docker Compose

Browser calls go to same-origin `/api`. Next rewrites that to Nest. Server components use `API_INTERNAL_URL` (`http://api:3001` inside Compose, `http://localhost:3001` on the host).

After `git pull` or any edit under `packages/`, run `npm run build:packages`. `dist/` is gitignored, and the **dev** Compose bind mounts read it from the host. The production image builds the packages itself.

## Run locally (Docker)

```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env
docker compose up --build
```

- Web: http://localhost:3000
- API: http://localhost:3001
- Health: `/health` (process + DB), `/live` (liveness), `/ready` (DB)
- Postgres: `localhost:5432` (`nechto` / `nechto` / db `nechto`)

On Windows, Docker Desktop bind mounts do not emit file events. Compose turns on polling: webpack for the web app, `tsc --watch` for the API. The web container runs `next dev --webpack` so Tailwind's PostCSS config is picked up. Host edits reload without recreating the containers.

```bash
docker compose up db -d
npm run db:migrate    # prisma migrate dev (local)
npm run db:deploy     # prisma migrate deploy
npm run db:generate   # prisma generate
npm run db:seed       # dev artists, then likes, views, comments, follows, notifications
npm run db:seed:social
```

`db:seed` is the one command for a full local house. `db:seed:social` clears and rebuilds only the social graph. Seed password for every artist: `password123`. Do not run either against production.

Password recovery uses `MAIL_TRANSPORT=json` locally. For real delivery set `MAIL_TRANSPORT=smtp` plus `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, and optionally `SMTP_USER` / `SMTP_PASSWORD`. Production requires SMTP. Do not point this dev stack at the public domain.

## Production

The public site is not a VPS and not `docker compose up`. It runs on a home server from `docker-compose.prod.yml`. The ISP connection is behind CGNAT, so the machine does not receive inbound 80/443. Cloudflare Tunnel (`cloudflared` on the host, tunnel name `home`) dials out and publishes `https://nechto.by` to `http://127.0.0.1:3000`. There is no A record to the house, and no port forward. SSH is Tailscale, not a public port 22.

`nechto.by` uses Cloudflare nameservers. Mail stays at hoster.by and those DNS records stay **DNS only** (not proxied): MX `mx.hoster.by`, the SPF TXT, the DKIM TXT at `mail._domainkey`, and the `autoconfig` / `autodiscover` CNAMEs. Proxying them breaks delivery. Transactional mail is SMTP as `noreply@nechto.by` through `glade.hoster.by:465`. The address in the product copy is `support@nechto.by`.

```bash
cp .env.production.example .env.production   # on the server, not in git
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

- Web image: `next build` (`output: 'standalone'`), listen `127.0.0.1:3000` only.
- API image: `nest build`, then `prisma migrate deploy`. No host port.
- Postgres 16 only on the Docker network. No host port.
- `COOKIE_SECURE=true`. The browser session is HTTPS at Cloudflare; the hop from the tunnel to the container is HTTP on localhost.
- `NODE_ENV=production` refuses to boot unless `MAIL_TRANSPORT=smtp`.
- Do not seed. `password123` is the dev house only.
- `www` is not published.

Another project on the same machine gets its own directory and Compose project name, and another hostname on the same tunnel. Do not reuse host ports 3000, 3001, or 5432.

## Local (without Docker apps)

```bash
npm install
docker compose up db -d
npm run db:migrate
npm run dev:api
npm run dev:web
```

## Tests and checks

```bash
npm run test:packages # Jest (api-client)
npm run test:api      # Jest unit (Nest)
npm run test:api:e2e  # Jest + Supertest
npm run test:e2e      # Playwright (starts web unless already running)
npm test              # all of the above

npm run typecheck
npm run lint
npm run format        # write
npm run format:check  # CI
```

CI jobs: `quality` (format + lint + typecheck + package tests), then `api-test` and `web-e2e` in parallel. The aggregator job is `ci`.

On Windows, do not run repo-wide `npm run format:check`. Prettier only the files you touched. `package-lock.json` is regenerated with Node 22.18 in Docker, not with the host npm.

## Building it with an AI agent

This repo is written by a person and a Cursor agent together. The person sets the product, looks at the house, and says what is wrong. The agent reads the code, makes the smallest change that matches, and checks the result in the browser. It does not invent a parallel design and it does not commit unless asked.

How that is kept honest:

- `AGENTS.md` and `.cursor/rules/` are the standing brief: stack, boundaries, when tests run, when a commit or a PR is allowed.
- UI copy is Russian and English. Code comments stay English.
- The web app only talks to the API through `@nechto/api-client` / `@nechto/api-contract`.
- Auth stays in an httpOnly cookie. Secrets and plaintext passwords are not logged.
- A commit is a Conventional Commit in English, and only after an explicit ask. A pull request is a separate ask. Nothing lands on `main` from the agent.
- Before a PR, the same checks CI runs (`quality`, `api-test`, `web-e2e`) are run locally.

The agent is a pair at the keyboard, not an author of the house. Taste, scope, and the decision to ship stay with the person.
