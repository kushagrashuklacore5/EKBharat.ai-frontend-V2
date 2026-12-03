# Deploying the platform

Everything is deployed from this repository with Docker Compose: `deploy/docker-compose.yml`.

| Service | Image | What it does |
|---|---|---|
| `web` | `deploy/Dockerfile` target `web` (nginx) | The website and the Vidya app; forwards `/vidya-api/` to `gateway` and `/api/` to `contact`. Published on host port 8080 |
| `gateway` | target `node` | Vidya gateway: Google sign-in, visitor time limits, calls the Tutor API. Data in volume `gateway` |
| `api` | target `node` | Tutor API (LangGraph tutor, courses, books, practice) |
| `worker` | target `node` | Background jobs (question sets, grading, daily plans) |
| `migrate` | target `node` | Applies database migrations, then exits; `api` and `worker` wait for it |
| `math-solver` | `platform/services/math-solver` | SymPy service on an internal network with no outside access |
| `postgres` | `pgvector/pgvector:pg17` | Database, in volume `pgdata`; not published on the host |
| `contact` | target `node` | Contact and enquiry mail server |

Every service restarts unless stopped; `api`, `worker`, `gateway` and `web` have health checks. The node services run read-only, without capabilities, as the `node` user.

> These files have not been run yet: Docker was not available on the machine where they were written. Do a trial deployment on a staging server first.

## 1. Server

A Linux server with Docker Engine and the Compose plugin, and a TLS-terminating reverse proxy or load balancer in front of port 8080 (the site must be served over https).

## 2. Settings

```bash
cp deploy/.env.example deploy/.env
```

Fill in every value. `deploy/.env` is ignored by Git; better still, inject the values from your secret manager. Production mode (`PLATFORM_ENV=production`) refuses to start unless:

- `KMS_PROVIDER` is `aws` or `gcp` (with its key settings): stored data is encrypted with keys from a cloud KMS
- mail is `smtp` or `http_json` with real credentials
- `PUBLIC_BASE_URL` and `ALLOWED_ORIGINS` are https, `METRICS_TOKEN` is set
- `DOCUMENTS_ENABLED=false`: document uploads stay off until an India-hosted object store exists
- the gateway has `GOOGLE_CLIENT_ID` (with your https domain as an authorised JavaScript origin)

Every variable is described in `platform/deploy/ENVIRONMENT.md`; `node platform/tooling/preflight.ts` checks them.

## 3. First start

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
docker compose -f deploy/docker-compose.yml ps        # all healthy; migrate "exited (0)"
```

On an empty database, create the tenant and the learner Vidya teaches as, and route the AI:

```bash
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm migrate node"
$C platform/apps/api/src/cli.ts tenant:create --slug demo-univ --name "Ek Bharat.AI" --admin admin@your-domain
$C platform/apps/api/src/cli.ts tenant:enable-module --slug demo-univ --module education.tutor
$C platform/apps/api/src/cli.ts platform-admin --email admin@your-domain
```

Add the Vidya learner as a member with the `student` role (`POST /api/members` as the admin), add the Groq connection and routes (`platform/tooling/setup-ai.ts` with `GROQ_API_KEY` set; Zero Data Retention must be on), then issue the gateway's session:

```bash
$C platform/apps/api/src/cli.ts session:issue --slug demo-univ --email demo.visitor@your-domain --days 30
```

Put the printed token in `TUTOR_SESSION_TOKEN` and restart the gateway (`docker compose ... up -d gateway`). The token is for one student-only account, lasts at most 30 days and is printed once: renew it before it expires. The command also prints how to revoke it.

## 4. Moving an existing database

To keep the users, courses, books, practice and progress of a running installation:

```bash
pg_dump --format=custom --no-owner --dbname "$OLD_DATABASE_URL" > ekbharat.dump      # from the old server
docker compose ... exec -T postgres pg_restore -U platform_owner -d ekbharat --no-owner < ekbharat.dump
```

Use the same `PLATFORM_MASTER_KEY` (or the same KMS key) as the old installation, or the encrypted data cannot be read. `platform/tooling/backup/` has backup and restore scripts.

## 5. Updates

```bash
git pull
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

`migrate` runs again first; applied migrations are never edited.

## 6. Backups

Back up the `pgdata` volume (or use `platform/tooling/backup/`), the `documents` and `gateway` volumes, and the KMS key or master key. Without the key, backups cannot be read.

## Not covered

The `Ai-Product/` Python demos (Vaani voice, proctoring) run separately and are not in this Compose file.
