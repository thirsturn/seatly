interface RateLimitRecord {
  count: number;
  resetAt: number;
}

/**
 * In-memory token bucket rate limiter to protect sensitive authentication endpoints
 * against credential stuffing and brute-force attacks.
 */
class InMemoryRateLimiter {
  private map: Map<string, RateLimitRecord> = new Map();
  private maxAttempts: number;
  private windowMs: number;

  constructor(maxAttempts: number, windowMs: number) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;

    // Periodically prune expired entries to avoid memory leaks
    if (typeof setInterval !== "undefined") {
      const timer = setInterval(() => {
        const now = Date.now();
        for (const [key, record] of this.map.entries()) {
          if (record.resetAt <= now) {
            this.map.delete(key);
          }
        }
      }, 60 * 1000);
      if (timer && typeof timer === "object" && "unref" in timer) {
        (timer as NodeJS.Timeout).unref();
      }
    }
  }

  public check(key: string): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const now = Date.now();
    const record = this.map.get(key);

    if (!record || record.resetAt <= now) {
      return { allowed: true, remaining: this.maxAttempts, retryAfterSeconds: 0 };
    }

    if (record.count >= this.maxAttempts) {
      const retryAfterSeconds = Math.ceil((record.resetAt - now) / 1000);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    return { allowed: true, remaining: this.maxAttempts - record.count, retryAfterSeconds: 0 };
  }

  public recordAttempt(key: string): void {
    const now = Date.now();
    const record = this.map.get(key);

    if (!record || record.resetAt <= now) {
      this.map.set(key, { count: 1, resetAt: now + this.windowMs });
    } else {
      record.count += 1;
    }
  }

  public reset(key: string): void {
    this.map.delete(key);
  }
}

// Global singletons (reused across invocations within node processes)
const globalStore = globalThis as unknown as {
  loginRateLimiter?: InMemoryRateLimiter;
  passwordResetRateLimiter?: InMemoryRateLimiter;
};

// 5 failed login attempts per 10 minutes per identifier
export const loginRateLimiter =
  globalStore.loginRateLimiter ?? new InMemoryRateLimiter(5, 10 * 60 * 1000);

// 3 password reset requests per 15 minutes per email
export const passwordResetRateLimiter =
  globalStore.passwordResetRateLimiter ?? new InMemoryRateLimiter(3, 15 * 60 * 1000);

if (process.env.NODE_ENV !== "production") {
  globalStore.loginRateLimiter = loginRateLimiter;
  globalStore.passwordResetRateLimiter = passwordResetRateLimiter;
}
