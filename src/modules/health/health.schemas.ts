export const healthSchemas = {
  healthCheck: {
    response: {
      200: {
        type: "object",
        required: ["status", "timestamp"],
        properties: {
          status: { type: "string", enum: ["ok"] },
          timestamp: { type: "string", format: "date-time" }
        }
      }
    }
  }
} as const;
