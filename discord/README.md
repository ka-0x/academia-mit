# Khaos Group Discord Infrastructure

Independent Discord infrastructure for the existing **KHAOS GROUP** server. It lives inside the website repository at `discord/`, uses its own `package.json`, and has no runtime dependency on the website. The website build and deployment do not read or call anything in this folder.

Two separately executable components share configuration and contracts:

| Component | Entry points | Purpose |
| --- | --- | --- |
| Server provisioner | `provision:setup`, `provision:update`, `provision:verify`, `provision:report` | Create and verify the active categories and channels, 20 roles and permission overwrites with idempotent, config-driven plans. The full configuration is preserved; only categories marked active are provisioned or verified. |
| Operations bot | `bot:start`, Docker | Runs the Discord application, registers the `/khaos` administrative commands, exposes health checks, and provides a disabled-by-default signed endpoint for the future website notification integration. |

## Repository inspection and design decisions

- The website is a static Astro 5 + React 19 site. Its notifications are generated at build time (`/notifications.json` and per-page notification data) and delivered in the browser; there is no backend, database or server-side job runner.
- No Discord code existed before this work. The only existing notification logic (website reminders) remains untouched. The Discord notification endpoint described below is an interface for a future phase; it does not duplicate that logic and no website code calls it.
- Discord services cannot disable or slow the website because the website has no Discord imports, environment variables or build steps.
- Configuration is the source of truth in `provisioner/config/*.json`. Channel names are unique per category, not globally: `investment-memoranda` exists under Khaos Capital and Khaos Private Equity, and `research-methodology` under Group Research and Khaos Academy. Qualified keys such as `"06 — KHAOS CAPITAL [KC]/investment-memoranda"` handle channel-specific access lists.
- Channel types: `announcement` for the announcement channels readable company-wide; `forum` for research proposals, research papers, active research, technical reports, product development and project discussions (7 channels); `voice` for three rooms (`group-meeting-room`, `academy-study-room`, `community-lounge`); `text` for the rest.
- Roles separate authority from affiliation. Nobody gets `Administrator`; the bot role gets only the permissions it needs (`ViewChannel`, `SendMessages`, `SendMessagesInThreads`, `EmbedLinks`, `AttachFiles`, `ReadMessageHistory`, `AddReactions`, `UseApplicationCommands`, `CreatePublicThreads`, `CreatePrivateThreads`, `ManageThreads`, `ManageMessages`, `ManageChannels`, `ManageRoles`). It can see confidential channels for management, but reading history, posting and reactions are denied there.
- Confidential channels (`confidential-executive`, `board-and-advisory`, `capital-allocation`, `management-decisions`, `vulnerability-research`, `penetration-testing`, `responsible-disclosure`, `security-reports`, `security-assessments`, both `investment-memoranda` channels, `deal-sourcing`, `due-diligence`, `deal-review`, `legal-and-contracts`, `intellectual-property`, `incident-management`, `information-security`, `private-personnel`) deny `@everyone` and are allow-listed to specific leadership, business and compliance roles.
- The server name `KHAOS GROUP` is checked by confirmation before writing. The ID is validated as a numeric snowflake. Discord user accounts are never automated; only an official bot token is used.

## Directory layout

```
discord/
├── bot/src/                 bot entry, slash commands, audit log, health and notification endpoint
├── provisioner/
│   ├── config/              categories.json, channels.json, roles.json, permissions.json
│   ├── scripts/             setup.ts, verify.ts, update.ts, report.ts
│   └── src/                 config validation, planner, safe transport, provisioner, verifier, report writer
├── shared/contracts/        channel types, permission bits, notification schema and signature helpers
├── tests/                   node:test suites for provisioner, verifier, transport and notification contract
├── Dockerfile, docker-compose.yml, .dockerignore
├── .env.example, .gitignore
└── README.md
```

## Prerequisites (manual steps you must do)

1. **Discord Developer Portal** (https://discord.com/developers/applications):
   - Create an application named `Khaos Operations Bot`.
   - Open **Bot**, create/reset the token, copy it once into `discord/.env` as `DISCORD_BOT_TOKEN`. Never commit it.
   - Enable **Server Members Intent** only if you later add member features; the current bot only needs the `Guilds` intent.
   - Copy **Application ID** into `DISCORD_CLIENT_ID`.
   - Under **OAuth2 → URL Generator**, select scopes `bot` and `applications.commands`, and the permissions listed for the bot role above (`Manage Channels`, `Manage Roles`, `View Channels`, `Read Message History`, `Send Messages`, `Send Messages in Threads`, `Embed Links`, `Attach Files`, `Manage Messages`, `Manage Threads`, `Add Reactions`, `Create Public Threads`, `Create Private Threads`, `Use Application Commands`). Do **not** grant `Administrator`. Open the generated URL and add the bot to the existing **KHAOS GROUP** server.
2. **Server ID**: enable Developer Mode in Discord (User Settings → Advanced), right-click the KHAOS GROUP server icon, and copy the server ID into `DISCORD_GUILD_ID`. Confirm it is the existing server, not a new one.
3. **Community feature**: the `16 — COMMUNITY & EXTERNAL COLLABORATION` category opens public channels to `@everyone`. The plan blocks if the server's `COMMUNITY` feature is not active. Verify the server already has Community enabled (Server Settings → Enable Community). If you deliberately do not want a public community area, review `permissions.json` before enabling it; the provisioner will not bypass this guard.
4. **Optional admin role IDs**: after the first setup, copy the role IDs for `Founder / CEO` and `Executive Leadership` into `DISCORD_ADMIN_ROLE_IDS` (comma-separated). Server managers with `Manage Server` can already use commands.
5. **Bot role position and assignment**: the provisioner runs in two stages. Stage 1 creates only the missing roles and stops. An administrator must then move the integration-managed `Khaos Group Operations` role above all configured roles in Server Settings → Roles (if Discord permits it) and assign the custom `Khaos Operations Bot` role to the bot member. Stage 2 runs only after these checks pass. Never grant `Administrator` to any bot role.
6. **Invite content**: the invite used to add the bot must include the `applications.commands` scope for slash commands to appear.

Copy `discord/.env.example` to `discord/.env` and fill in the values. `discord/.env` is ignored by Git.

## Install and validate locally

Requirements: Node.js 22.6 or newer (Node 24 recommended), npm.

```bash
cd discord
npm ci
npm run typecheck
npm test
npm run build
```

The unit tests use an in-memory Discord transport and a mock HTTP transport. They do not need a real token and do not modify any server.

## Provisioning workflow

Always start with a dry run. The CLI always prints the plan first; `setup` and `update` only write when `--yes` is passed.

```bash
cd discord
npm run provision:setup -- --dry-run       # plan only, no writes
npm run provision:setup -- --yes           # apply the setup plan
npm run provision:verify                   # read-only verification, writes report
npm run provision:update -- --dry-run      # inspect drift
npm run provision:update -- --yes          # apply safe updates
npm run provision:report                   # full Markdown + JSON verification report
```

Docker equivalents (after `docker compose build`):

```bash
docker compose run --rm --entrypoint "node dist/provisioner/scripts/setup.js" provisioner --dry-run
docker compose run --rm --entrypoint "node dist/provisioner/scripts/setup.js" provisioner --yes
docker compose run --rm --entrypoint "node dist/provisioner/scripts/verify.js" provisioner
```

Behaviour:

- **Stage 1 (bootstrap roles)**: on a fresh server, the provisioner reads the bot user from `GET /users/@me`, reads its guild member roles from `GET /guilds/{guildId}/members/{userId}`, and identifies the real integration-managed role from role metadata (`managed` plus `tags.bot_id`), not from its name. It checks the bot permissions, creates only the missing configured roles, and stops. It returns `stage: bootstrap_required` and does not create categories, channels or overwrites.
- **Administrator action**: move the integration-managed role above all configured roles in Discord Server Settings → Roles (if Discord permits it), assign the custom `Khaos Operations Bot` role to the bot member, and ensure no bot role has `Administrator`.
- **Stage 2 (complete provisioning)**: the next run repeats the identity checks, confirms the bot holds `Khaos Operations Bot`, confirms its highest role and integration role are above every configured role it must manage, checks required permissions, and validates all planned role-position operations against unmanaged roles and collisions. Only then does it apply role positions and continue with categories, channels and overwrites.
- **setup**: creates missing roles in stage 1 and stops; stage 2 creates missing roles, categories, channels and overwrites only after hierarchy readiness. Never deletes, never overwrites an existing topic or permission, and waits for the next `update` run to change existing resources.
- **update**: updates only drift it is allowed to change (role properties/positions, channel topics, permission overwrites) after the same hierarchy readiness checks. It never deletes channels or roles, never moves managed integration roles, never moves the bot's highest role, and never changes an existing channel's type.
- **verify / report**: read-only. Reports the active categories and channels, types, all roles, the real bot identity and integration role, custom bot role assignment, bot permissions, role hierarchy readiness, confidential-channel protection, community isolation, and unmanaged resources. Hierarchy and bot-role failures are failures, not warnings. Writes `reports/verification-<timestamp>.md` and `.json` (ignored by Git).
- **Failure behaviour**: if hierarchy or a required check fails, or Discord rejects role-position changes, provisioning stops before any category, channel or overwrite is created. Stage 1 creates only roles. Re-running is safe and resumable; existing resources are not duplicated or deleted.
- **Conflicts** (duplicate role/category names, wrong channel type, missing Community feature) block the plan before any write. Fix them manually.
- **Safety**: stable lookup by ID/name/category, numeric ID checks, retry with backoff, 429 `retry_after` handling (capped), 5xx retry, structured JSON logs, secrets never logged. No delete endpoints exist in the transport. Never guesses the bot role and never moves managed roles.

### Verification report

The real-server report is produced by `npm run provision:report` after you supply `discord/.env` and run setup. No token is stored in this repository, so the repository does not contain a real-server PASS report yet. The automated tests verify the same checks against an in-memory server, including all 17 categories, all 161 channels and types, all 20 roles, confidential protection, community isolation, idempotent re-runs, and safe failure recovery.

## Running the bot

```bash
cd discord
npm run bot:start
```

The bot starts independently of the website. It logs in with `DISCORD_BOT_TOKEN`, checks the guild, registers the `/khaos` slash command for `DISCORD_GUILD_ID`, and starts the health server on `BOT_HEALTH_HOST:BOT_HEALTH_PORT` (default `0.0.0.0:3001` in Docker, use `127.0.0.1` on a local host if you prefer).

Health check:

```bash
curl -s http://127.0.0.1:3001/healthz
```

The response has `ok`, `discordReady`, `uptimeSec`, `guildId` and `notificationEndpoint`. The endpoint returns HTTP 200 only when the Discord client is ready.

Commands (administrators only; requires `Manage Server` or a role listed in `DISCORD_ADMIN_ROLE_IDS`):

- `/khaos status` — bot latency, uptime and server counts.
- `/khaos verify` — read-only verification summary in Discord.
- `/khaos config` — active configuration summary.

Every command use and denial is written to the audit log (`DISCORD_AUDIT_LOG_FILE`, default `./data/audit.log`). Slash commands are registered per guild to `DISCORD_GUILD_ID`; the bot refuses to register elsewhere.

## Docker deployment

```bash
cd discord
cp .env.example .env    # fill in the values
docker compose build
docker compose up -d discord-bot
docker compose logs -f discord-bot
docker compose ps
```

- Restart policy: `unless-stopped`. Graceful shutdown on `SIGTERM`/`SIGINT`.
- Health check: the image and compose healthcheck call `/healthz`.
- Data: `discord-data` named volume stores `notifications.json` and `audit.log`. The container runs as user `node`.
- The health port is published on `127.0.0.1:3001` only. If the future website notification endpoint must be reached from another host, put a TLS reverse proxy in front of it; do not expose it directly.
- The website can be deployed, rebuilt or stopped without affecting this container, and vice versa.

## Website notification integration readiness (future phase)

This phase does **not** connect the website to Discord. It provides only an interface:

- Shared contract `shared/contracts/notifications.ts` defines the event schema (types: `academic`, `research`, `ctf`, `engineering`, `announcement`, `meeting`, `project`), URL validation (`https` only), strict channel mapping and HMAC-SHA256 request signing.
- Endpoint: `POST /internal/notifications` on the bot's health server. It is **disabled (404)** unless `DISCORD_NOTIFY_WEBHOOK_SECRET` (32+ characters) is set and `DISCORD_NOTIFY_CHANNEL_MAP` maps event types to numeric channel IDs.
- Security: `X-Khaos-Timestamp` and `X-Khaos-Signature` headers (`sha256=<hex>` over `<timestamp>.<raw body>`), 5-minute replay window, body size limit, constant-time signature compare, duplicate prevention by persistent delivered-ID store, delivery log, audit log. Failures return `503` without marking delivered so the sender can retry; duplicates return `409`.
- The website's existing notification generator stays the single source of truth. The future phase should add a build/server-side sender that reads generated website notifications and signs requests to this endpoint. No website page code should ever hold the bot token or secret.

## Website isolation

Nothing under the website's `src/` or build imports `discord/`. The website build and preview continue to work with this directory removed or with Discord offline. No website files were modified for this task.

## Tests

```bash
cd discord
npm test
```

Suites:

- `tests/provisioner.test.mjs`: configuration completeness (22 configured categories: 5 active and 15 active channels; 17 inactive categories and 161 inactive channels retained; activation works without code changes), bot without Administrator, confidential and community access rules, dry-run and missing-Community block, two-stage bootstrap and resumable completion, bot identity and integration-role detection failures, hierarchy blocking before categories/channels, fatal role-position rejection, managed-role rejection, unmanaged role collision handling, verification failures (missing resources, channel type, permission leaks, community leak, real bot role checks), safe update, update hierarchy drift, simulated API failure and retry recovery, 429/5xx transport handling and secret-free errors.
- `tests/notifications.test.mjs`: schema validation, signing and replay protection, channel mapping, delivery deduplication store, endpoint auth/duplicate/routing/failure behaviour and disabled default.

Real Discord server provisioning and permission testing require your token and server access. They are the manual steps above; they were not executed here.
