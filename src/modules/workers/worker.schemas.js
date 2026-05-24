const workerProperties = {
  id: { type: "string" },
  hostname: { type: "string" },
  status: { type: "string", enum: ["online", "offline"] },
  last_heartbeat_at: { type: "string", format: "date-time" },
  started_at: { type: "string", format: "date-time" }
};

const workerObjectSchema = {
  type: "object",
  required: ["id", "hostname", "status", "last_heartbeat_at", "started_at"],
  properties: workerProperties
};

export const workerSchemas = {
  listWorkers: {
    response: {
      200: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "array",
            items: workerObjectSchema
          }
        }
      }
    }
  },
  heartbeat: {
    body: {
      type: "object",
      required: ["workerId"],
      additionalProperties: false,
      properties: {
        workerId: { type: "string", minLength: 1, maxLength: 200 }
      }
    },
    response: {
      200: {
        type: "object",
        required: ["data"],
        properties: {
          data: workerObjectSchema
        }
      }
    }
  }
};
