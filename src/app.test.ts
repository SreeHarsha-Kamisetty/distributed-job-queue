import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app";

const mocks = vi.hoisted(() => ({
  dbRaw: vi.fn(),
  createQueue: vi.fn(),
  findQueueById: vi.fn(),
  findQueueByName: vi.fn(),
  listQueues: vi.fn(),
  cancelJob: vi.fn(),
  createJob: vi.fn(),
  findJobById: vi.fn(),
  listJobsForQueue: vi.fn(),
  retryJob: vi.fn(),
  listWorkers: vi.fn(),
  upsertWorkerHeartbeat: vi.fn()
}));

vi.mock("./db/knex", () => ({
  db: {
    raw: mocks.dbRaw
  },
  closeDb: vi.fn()
}));

vi.mock("./modules/queues/queue.repository", () => ({
  createQueue: mocks.createQueue,
  findQueueById: mocks.findQueueById,
  findQueueByName: mocks.findQueueByName,
  listQueues: mocks.listQueues
}));

vi.mock("./modules/jobs/job.repository", () => ({
  cancelJob: mocks.cancelJob,
  createJob: mocks.createJob,
  findJobById: mocks.findJobById,
  listJobsForQueue: mocks.listJobsForQueue,
  retryJob: mocks.retryJob
}));

vi.mock("./modules/workers/worker.repository", () => ({
  listWorkers: mocks.listWorkers,
  upsertWorkerHeartbeat: mocks.upsertWorkerHeartbeat
}));

const queueId = "11111111-1111-4111-8111-111111111111";
const jobId = "22222222-2222-4222-8222-222222222222";
const timestamp = "2026-05-24T10:00:00.000Z";

const queue = {
  id: queueId,
  name: "default",
  max_attempts: 3,
  visibility_timeout_seconds: 60,
  created_at: timestamp
};

const job = {
  id: jobId,
  queue_id: queueId,
  type: "demo.noop",
  payload: { source: "test" },
  status: "pending",
  priority: 1,
  attempts: 0,
  max_attempts: 3,
  run_at: timestamp,
  locked_by: null,
  locked_until: null,
  last_error: null,
  created_at: timestamp,
  updated_at: timestamp,
  completed_at: null
};

const worker = {
  id: "worker-test-1",
  hostname: "test-host",
  status: "online",
  last_heartbeat_at: timestamp,
  started_at: timestamp
};

describe("API routes", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    mocks.dbRaw.mockResolvedValue({ rows: [{ ok: 1 }] });
    app = await buildApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("checks service health", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ok" });
    expect(mocks.dbRaw).toHaveBeenCalledWith("select 1");
  });

  it("lists queues", async () => {
    mocks.listQueues.mockResolvedValue([queue]);

    const response = await app.inject({
      method: "GET",
      url: "/queues"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: [queue] });
  });

  it("gets queue by id", async () => {
    mocks.findQueueById.mockResolvedValue(queue);

    const response = await app.inject({
      method: "GET",
      url: `/queues/${queueId}`
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: queue });
    expect(mocks.findQueueById).toHaveBeenCalledWith(queueId);
  });

  it("returns 404 when queue id is not found", async () => {
    mocks.findQueueById.mockResolvedValue(undefined);

    const response = await app.inject({
      method: "GET",
      url: `/queues/${queueId}`
    });

    expect(response.statusCode).toBe(404);
  });

  it("validates queue id params", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/queues/not-a-uuid"
    });

    expect(response.statusCode).toBe(400);
    expect(mocks.findQueueById).not.toHaveBeenCalled();
  });

  it("creates a queue", async () => {
    mocks.createQueue.mockResolvedValue(queue);

    const response = await app.inject({
      method: "POST",
      url: "/queues",
      payload: {
        name: "default",
        maxAttempts: 3,
        visibilityTimeoutSeconds: 60
      }
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ data: queue });
    expect(mocks.createQueue).toHaveBeenCalledWith({
      name: "default",
      maxAttempts: 3,
      visibilityTimeoutSeconds: 60
    });
  });

  it("validates create queue body", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/queues",
      payload: {
        name: "",
        unexpected: true
      }
    });

    expect(response.statusCode).toBe(400);
    expect(mocks.createQueue).not.toHaveBeenCalled();
  });

  it("creates a job in a queue", async () => {
    mocks.findQueueByName.mockResolvedValue(queue);
    mocks.createJob.mockResolvedValue(job);

    const response = await app.inject({
      method: "POST",
      url: "/queues/default/jobs",
      payload: {
        type: "demo.noop",
        payload: { source: "test" },
        priority: 1
      }
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ data: job });
    expect(mocks.createJob).toHaveBeenCalledWith({
      queue,
      type: "demo.noop",
      payload: { source: "test" },
      priority: 1,
      runAt: undefined,
      maxAttempts: undefined
    });
  });

  it("validates create job body", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/queues/default/jobs",
      payload: {
        type: "",
        priority: 101
      }
    });

    expect(response.statusCode).toBe(400);
    expect(mocks.findQueueByName).not.toHaveBeenCalled();
  });

  it("returns 404 when creating a job for missing queue", async () => {
    mocks.findQueueByName.mockResolvedValue(undefined);

    const response = await app.inject({
      method: "POST",
      url: "/queues/missing/jobs",
      payload: {
        type: "demo.noop"
      }
    });

    expect(response.statusCode).toBe(404);
    expect(mocks.createJob).not.toHaveBeenCalled();
  });

  it("lists jobs for a queue", async () => {
    mocks.findQueueByName.mockResolvedValue(queue);
    mocks.listJobsForQueue.mockResolvedValue([job]);

    const response = await app.inject({
      method: "GET",
      url: "/queues/default/jobs"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: [job] });
    expect(mocks.listJobsForQueue).toHaveBeenCalledWith(queueId);
  });

  it("returns 404 when listing jobs for missing queue", async () => {
    mocks.findQueueByName.mockResolvedValue(undefined);

    const response = await app.inject({
      method: "GET",
      url: "/queues/missing/jobs"
    });

    expect(response.statusCode).toBe(404);
  });

  it("gets job by id", async () => {
    mocks.findJobById.mockResolvedValue(job);

    const response = await app.inject({
      method: "GET",
      url: `/jobs/${jobId}`
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: job });
    expect(mocks.findJobById).toHaveBeenCalledWith(jobId);
  });

  it("returns 404 when job id is not found", async () => {
    mocks.findJobById.mockResolvedValue(undefined);

    const response = await app.inject({
      method: "GET",
      url: `/jobs/${jobId}`
    });

    expect(response.statusCode).toBe(404);
  });

  it("validates job id params", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/jobs/not-a-uuid"
    });

    expect(response.statusCode).toBe(400);
    expect(mocks.findJobById).not.toHaveBeenCalled();
  });

  it("retries a failed job", async () => {
    mocks.retryJob.mockResolvedValue(job);

    const response = await app.inject({
      method: "POST",
      url: `/jobs/${jobId}/retry`
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: job });
    expect(mocks.retryJob).toHaveBeenCalledWith(jobId);
  });

  it("returns 400 when job cannot be retried", async () => {
    mocks.retryJob.mockResolvedValue(undefined);

    const response = await app.inject({
      method: "POST",
      url: `/jobs/${jobId}/retry`
    });

    expect(response.statusCode).toBe(400);
  });

  it("cancels a pending job", async () => {
    mocks.cancelJob.mockResolvedValue({ ...job, status: "cancelled" });

    const response = await app.inject({
      method: "POST",
      url: `/jobs/${jobId}/cancel`
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: { ...job, status: "cancelled" } });
    expect(mocks.cancelJob).toHaveBeenCalledWith(jobId);
  });

  it("returns 400 when job cannot be cancelled", async () => {
    mocks.cancelJob.mockResolvedValue(undefined);

    const response = await app.inject({
      method: "POST",
      url: `/jobs/${jobId}/cancel`
    });

    expect(response.statusCode).toBe(400);
  });

  it("lists workers", async () => {
    mocks.listWorkers.mockResolvedValue([worker]);

    const response = await app.inject({
      method: "GET",
      url: "/workers"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: [worker] });
  });

  it("records worker heartbeat", async () => {
    mocks.upsertWorkerHeartbeat.mockResolvedValue(worker);

    const response = await app.inject({
      method: "POST",
      url: "/workers/heartbeat",
      payload: {
        workerId: "worker-test-1"
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: worker });
    expect(mocks.upsertWorkerHeartbeat).toHaveBeenCalledWith("worker-test-1");
  });

  it("validates worker heartbeat body", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/workers/heartbeat",
      payload: {
        workerId: ""
      }
    });

    expect(response.statusCode).toBe(400);
    expect(mocks.upsertWorkerHeartbeat).not.toHaveBeenCalled();
  });
});
