import { redis } from "./redis";

const LOCK_TTL_MS = 5000; // 5 seconds max lock hold time

/**
 * Acquire a distributed Redis lock.
 * Returns the lock token if acquired, null if not.
 */
export async function acquireLock(
  key: string,
  ttlMs: number = LOCK_TTL_MS
): Promise<string | null> {
  const token = `${Date.now()}-${Math.random()}`;
  const lockKey = `lock:${key}`;

  // SET key token NX PX ttl — atomic, only sets if key doesn't exist
  const result = await redis.set(lockKey, token, "PX", ttlMs, "NX");

  if (result === "OK") {
    return token;
  }
  return null;
}

/**
 * Release a distributed lock only if we still own it (token matches).
 * Uses a Lua script for atomicity.
 */
export async function releaseLock(key: string, token: string): Promise<void> {
  const lockKey = `lock:${key}`;

  const script = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("DEL", KEYS[1])
    else
      return 0
    end
  `;

  await redis.eval(script, 1, lockKey, token);
}

/**
 * Execute a function while holding a lock.
 * Retries up to maxRetries times with a backoff delay.
 */
export async function withLock<T>(
  key: string,
  fn: () => Promise<T>,
  options: {
    ttlMs?: number;
    maxRetries?: number;
    retryDelayMs?: number;
  } = {}
): Promise<T> {
  const { ttlMs = LOCK_TTL_MS, maxRetries = 3, retryDelayMs = 100 } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const token = await acquireLock(key, ttlMs);

    if (token) {
      try {
        return await fn();
      } finally {
        await releaseLock(key, token);
      }
    }

    // Lock not acquired — wait and retry
    if (attempt < maxRetries) {
      await new Promise((resolve) =>
        setTimeout(resolve, retryDelayMs * (attempt + 1))
      );
      lastError = new Error(`Could not acquire lock for key: ${key}`);
    }
  }

  throw lastError ?? new Error(`Failed to acquire lock for key: ${key}`);
}
