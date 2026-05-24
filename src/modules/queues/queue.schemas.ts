const queueProperties = {
  id: { type: "string", format: "uuid" },
  name: { type: "string" },
  max_attempts: { type: "integer" },
  visibility_timeout_seconds: { type: "integer" },
  created_at: { type: "string", format: "date-time" }
} as const;

const queueResponse = {
  type: "object",
  required: ["data"],
  properties: {
    data: {
      type: "object",
      required: ["id", "name", "max_attempts", "visibility_timeout_seconds", "created_at"],
      properties: queueProperties
    }
  }
} as const;

export const queueSchemas = {
  listQueues: {
    response: {
      200: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "array",
            items: {
              type: "object",
              required: ["id", "name", "max_attempts", "visibility_timeout_seconds", "created_at"],
              properties: queueProperties
            }
          }
        }
      }
    }
  },
  getQueue: {
    params: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", format: "uuid" }
      }
    },
    response: {
      200: queueResponse
    }
  },
  createQueue: {
    body: {
      type: "object",
      required: ["name"],
      additionalProperties: false,
      properties: {
        name: { type: "string", minLength: 1, maxLength: 100 },
        maxAttempts: { type: "integer", minimum: 1, maximum: 100 },
        visibilityTimeoutSeconds: { type: "integer", minimum: 1, maximum: 3600 }
      }
    },
    response: {
      201: queueResponse
    }
  }
} as const;
