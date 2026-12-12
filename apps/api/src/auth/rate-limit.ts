export interface RateLimiterOptions {
  maxAttempts?: number;
  windowMs?: number;
}

export interface LoginRateLimiter {
  isBlocked(email: string, ip: string, now?: number): boolean;
  recordFailure(email: string, ip: string, now?: number): void;
  reset(email: string, ip: string): void;
}

function makeKey(email: string, ip: string): string {
  return `${email.trim().toLowerCase()}::${ip}`;
}

export function createLoginRateLimiter(options: RateLimiterOptions = {}): LoginRateLimiter {
  const maxAttempts = options.maxAttempts ?? 5;
  const windowMs = options.windowMs ?? 15 * 60 * 1000;
  const attemptsByKey = new Map<string, number[]>();

  function getActiveAttempts(key: string, now: number): number[] {
    const cutoff = now - windowMs;
    const existing = attemptsByKey.get(key);
    if (!existing) {
      return [];
    }
    const recent = existing.filter((timestamp) => timestamp > cutoff);
    if (recent.length === 0) {
      attemptsByKey.delete(key);
    } else if (recent.length !== existing.length) {
      attemptsByKey.set(key, recent);
    }
    return recent;
  }

  return {
    isBlocked(email: string, ip: string, now = Date.now()): boolean {
      const key = makeKey(email, ip);
      return getActiveAttempts(key, now).length >= maxAttempts;
    },

    recordFailure(email: string, ip: string, now = Date.now()): void {
      const key = makeKey(email, ip);
      const recent = getActiveAttempts(key, now);
      recent.push(now);
      attemptsByKey.set(key, recent);
    },

    reset(email: string, ip: string): void {
      attemptsByKey.delete(makeKey(email, ip));
    },
  };
}
