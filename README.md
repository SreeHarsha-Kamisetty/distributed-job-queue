# Distributed Job Queue

Fastify + PostgreSQL + Knex boilerplate for a distributed job queue.

## Run With Docker

```bash
docker compose up --build
```

API runs on:

```text
http://localhost:3000
```

Health check:

```bash
curl http://localhost:3000/health
```

Create a job:

```bash
curl -X POST http://localhost:3000/queues/default/jobs \
  -H "content-type: application/json" \
  -d '{"type":"email.send","payload":{"to":"harsha@example.com"},"priority":1}'
```

## Local Development

```bash
npm install
cp .env.example .env
npm run migrate:latest
npm run dev
```

Run worker:

```bash
npm run worker:dev
```

## Useful Scripts

- `npm run dev` - start API in watch mode
- `npm run worker:dev` - start worker in watch mode
- `npm run build` - compile TypeScript
- `npm run typecheck` - run TypeScript checks
- `npm test` - run route tests
- `npm run migrate:latest` - apply migrations
- `npm run migrate:rollback` - rollback last migration
- `npm run verify:api` - run a basic API verification flow against a running service
- `npm run docker:up` - run full Docker setup
- `npm run docker:down` - stop and remove Docker volumes

## API Verification

Start the stack:

```bash
docker compose up --build
```

In another terminal:

```bash
npm run verify:api
```

Override the service URL:

```bash
DISTRIBUTED_JOB_QUEUE_SERVICE_URL=http://localhost:3000 npm run verify:api
```

## Postman

Collection:

```text
postman/distributed-job-queue.postman_collection.json
```

Base URL variable:

```text
distributed-job-queue-service-url
```
