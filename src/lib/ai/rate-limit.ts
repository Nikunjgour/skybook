interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MAX_TRACKED_IPS = 2000;

// In-memory store IP address ke hisaab se request counts aur reset timestamps rakhta hai
const ipHits = new Map<string, RateLimitEntry>();

// Ye helper incoming HTTP request headers se client IP address safely extract karta hai. Input: Request object. Output: IP string.
export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

// Ye helper expired IP entries clean karta hai taaki in-memory Map zyada bada na ho. Input: current timestamp ms. Output: void.
function pruneExpiredEntries(now: number): void {
  if (ipHits.size <= MAX_TRACKED_IPS) {
    return;
  }
  for (const [key, entry] of ipHits.entries()) {
    if (entry.resetAt <= now) {
      ipHits.delete(key);
    }
  }
}

// Ye function given IP ke liye 1-minute sliding window me max 10 requests check aur increment karta hai. Input: client IP string. Output: RateLimitCheckResult.
export function checkAiRateLimit(ip: string): RateLimitCheckResult {
  const now = Date.now();
  pruneExpiredEntries(now);

  const existing = ipHits.get(ip);
  if (!existing || existing.resetAt <= now) {
    ipHits.set(ip, {
      count: 1,
      resetAt: now + WINDOW_MS,
    });
    return {
      allowed: true,
      remaining: MAX_REQUESTS_PER_WINDOW - 1,
      retryAfterSeconds: Math.ceil(WINDOW_MS / 1000),
    };
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, MAX_REQUESTS_PER_WINDOW - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}
