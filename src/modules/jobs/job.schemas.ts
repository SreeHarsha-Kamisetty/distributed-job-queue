const uuidParamSchema = {
  type: "object",
  required: ["id"],
  properties: {
    id: { type: "string", format: "uuid" }
  }
} as const;

const queueNameParamSchema = {
  type: "object",
  required: ["queueName"],
  properties: {
    queueName: { type: "string", minLength: 1, maxLength: 100 }
  }
} as const;

const jobProperties = {
  id: { type: "string", format: "uuid" },
  queue_id: { type: "string", format: "uuid" },
  type: { type: "string" },
  payload: { type: "object", additionalProperties: true },
  status: {
    type: "string",
    enum: ["pending", "running", "succeeded", "failed", "dead", "cancelled"]
  },
  priority: { type: "integer" },
  attempts: { type: "integer" },
  max_attempts: { type: "integer" },
  run_at: { type: "string", format: "date-time" },
  locked_by: { type: ["string", "null"] },
  locked_until: { type: ["string", "null"], format: "date-time" },
  last_error: { type: ["string", "null"] },
  created_at: { type: "string", format: "date-time" },
  updated_at: { type: "string", format: "date-time" },
  completed_at: { type: ["string", "null"], format: "date-time" }
} as const;

const jobRequiredFields = [
  "id",
  "queue_id",
  "type",
  "payload",
  "status",
  "priority",
  "attempts",
  "max_attempts",
  "run_at",
  "created_at",
  "updated_at"
] as const;

const jobObjectSchema = {
  type: "object",
  required: jobRequiredFields,
  properties: jobProperties
} as const;

const jobResponse = {
  type: "object",
  required: ["data"],
  properties: {
    data: jobObjectSchema
  }
} as const;

export const jobSchemas = {
  createJob: {
    params: queueNameParamSchema,
    body: {
      type: "object",
      required: ["type"],
      additionalProperties: false,
      properties: {
        type: { type: "string", minLength: 1, maxLength: 200 },
        payload: {
          type: "object",
          additionalProperties: true,
          default: {}
        },
        priority: { type: "integer", minimum: 0, maximum: 100 },
        runAt: { type: "string", format: "date-time" },
        maxAttempts: { type: "integer", minimum: 1, maximum: 100 }
      }
    },
    response: {
      201: jobResponse
    }
  },
  listJobsForQueue: {
    params: queueNameParamSchema,
    response: {
      200: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "array",
            items: jobObjectSchema
          }
        }
      }
    }
  },
  getJob: {
    params: uuidParamSchema,
    response: {
      200: jobResponse
    }
  },
  retryJob: {
    params: uuidParamSchema,
    response: {
      200: jobResponse
    }
  },
  cancelJob: {
    params: uuidParamSchema,
    response: {
      200: jobResponse
    }
  }
} as const;
