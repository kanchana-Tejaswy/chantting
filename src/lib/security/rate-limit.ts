import { NextResponse } from "next/server";

export const PRIVATE_NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "no-store, private",
};

interface RateLimitEntry {
  timestamps: number[];
  expiresAt: number;
}

const MAX_STORE_ENTRIES = 10_000;
const store = new Map<string, RateLimitEntry>();

export interface RateLimitCheckOptions {
  bucket: string;
  identifier: string;
  limit: number;
  windowMs: number;
  now?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

function pruneExpired(now: number) {
  if (store.size < MAX_STORE_ENTRIES) return;
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) {
      store.delete(key);
    }
  }
  if (store.size >= MAX_STORE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
}

const IP_V4_REGEX = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IP_V6_REGEX = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^([0-9a-fA-F]{1,4}:)+[0-9a-fA-F]{1,4}$/;

function isValidIp(ip: string): boolean {
  return IP_V4_REGEX.test(ip) || IP_V6_REGEX.test(ip);
}

export function extractClientIpFromHeaders(headers: Headers): string {
  // 1. Prefer trusted platform-managed proxy headers
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp && isValidIp(cfIp)) return cfIp;

  const vercelIp = headers.get("x-vercel-ip")?.trim();
  if (vercelIp && isValidIp(vercelIp)) return vercelIp;

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && isValidIp(realIp)) return realIp;

  // 2. Scan X-Forwarded-For right-to-left (nearest upstream proxy appended first)
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      const part = parts[i]!;
      if (isValidIp(part)) {
        return part;
      }
    }
  }

  return "anonymous-client";
}

export function extractClientIp(request: Request): string {
  return extractClientIpFromHeaders(request.headers);
}

export function consumeRateLimit({
  bucket,
  identifier,
  limit,
  windowMs,
  now = Date.now(),
}: RateLimitCheckOptions): RateLimitResult {
  const key = `${bucket}:${identifier}`;
  const windowStart = now - windowMs;
  const existing = store.get(key);
  const recent = (existing?.timestamps ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= limit) {
    const oldestInWindow = recent[0] ?? now;
    const retryMs = Math.max(oldestInWindow + windowMs - now, 1000);
    store.set(key, {
      timestamps: recent,
      expiresAt: oldestInWindow + windowMs,
    });
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryMs / 1000),
    };
  }

  pruneExpired(now);
  recent.push(now);
  store.set(key, {
    timestamps: recent,
    expiresAt: now + windowMs,
  });

  return {
    allowed: true,
    limit,
    remaining: Math.max(limit - recent.length, 0),
    retryAfterSeconds: 0,
  };
}

export function enforceApiRateLimit(options: {
  request: Request;
  bucket: string;
  userId?: string;
  limit: number;
  windowMs: number;
}): NextResponse | null {
  const identifier = options.userId || extractClientIp(options.request);
  const result = consumeRateLimit({
    bucket: options.bucket,
    identifier,
    limit: options.limit,
    windowMs: options.windowMs,
  });

  if (result.allowed) {
    return null;
  }

  return NextResponse.json(
    {
      error: "Too many requests. Please pause briefly and try again.",
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}

export function resetRateLimitStore(): void {
  store.clear();
}

