import { Redis } from "ioredis";

let client: Redis | null = null;

/** Returns the singleton Redis client. Throws if REDIS_URL is not set. */
export function getRedis(): Redis {
  if (client) return client;

  const url = process.env["REDIS_URL"];
  if (!url) {
    throw new Error(
      "REDIS_URL environment variable is required for OAuth session storage."
    );
  }

  client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 3 });
  return client;
}
