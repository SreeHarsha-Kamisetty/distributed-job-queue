import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  host: process.env.HOST ?? "0.0.0.0",
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required("DATABASE_URL", "postgres://jobqueue:jobqueue@localhost:5432/jobqueue"),
  workerId: process.env.WORKER_ID ?? `worker-${process.pid}`,
  workerQueue: process.env.WORKER_QUEUE ?? "default",
  workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS ?? 1000)
};
