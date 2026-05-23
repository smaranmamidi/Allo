import { redis } from "./redis";

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60; // 24 hours

export interface IdempotencyRecord {
  statusCode: number;
  body: unknown;
}

/**
 * Check if we have a cached response for this idempotency key.
 */
export async function getIdempotencyRecord(
  key: string,
  endpoint: string
): Promise<IdempotencyRecord | null> {
  const redisKey = `idempotency:${endpoint}:${key}`;
  const data = await redis.get(redisKey);
  if (!data) return null;

  try {
    return JSON.parse(data) as IdempotencyRecord;
  } catch {
    return null;
  }
}

/**
 * Store the response for an idempotency key.
 */
export async function setIdempotencyRecord(
  key: string,
  endpoint: string,
  record: IdempotencyRecord
): Promise<void> {
  const redisKey = `idempotency:${endpoint}:${key}`;
  await redis.setex(
    redisKey,
    IDEMPOTENCY_TTL_SECONDS,
    JSON.stringify(record)
  );
}

/**
 * Helper to extract idempotency key from request headers.
 */
export function getIdempotencyKey(request: Request): string | null {
  return request.headers.get("Idempotency-Key");
}
