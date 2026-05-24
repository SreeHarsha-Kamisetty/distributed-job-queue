const baseUrl = process.env.DISTRIBUTED_JOB_QUEUE_SERVICE_URL ?? "http://localhost:3000";

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers ?? {})
    }
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} failed: ${response.status} ${text}`);
  }

  return body;
}

function log(step, value) {
  console.log(`OK ${step}`);

  if (value !== undefined) {
    console.log(JSON.stringify(value, null, 2));
  }
}

async function main() {
  log("using base URL", { baseUrl });

  const health = await request("/health");
  log("health check", health);

  const queueName = `verify-${Date.now()}`;
  const queue = await request("/queues", {
    method: "POST",
    body: JSON.stringify({
      name: queueName,
      maxAttempts: 3,
      visibilityTimeoutSeconds: 30
    })
  });
  log("create queue", queue);

  const queues = await request("/queues");
  log("list queues", { count: queues.data.length });

  const job = await request(`/queues/${queueName}/jobs`, {
    method: "POST",
    body: JSON.stringify({
      type: "demo.noop",
      payload: {
        source: "verify-api"
      },
      priority: 1
    })
  });
  log("create job", job);

  const fetchedJob = await request(`/jobs/${job.data.id}`);
  log("get job", fetchedJob);

  const jobs = await request(`/queues/${queueName}/jobs`);
  log("list jobs", { count: jobs.data.length });

  const heartbeat = await request("/workers/heartbeat", {
    method: "POST",
    body: JSON.stringify({
      workerId: "verify-api-worker"
    })
  });
  log("worker heartbeat", heartbeat);

  const workers = await request("/workers");
  log("list workers", { count: workers.data.length });

  const cancelled = await request(`/jobs/${job.data.id}/cancel`, {
    method: "POST"
  });
  log("cancel pending job", cancelled);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
