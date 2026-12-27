import rateLimit from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { AuthenticationError, ConflictError, ApiError } from './errors.js';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

// Request ID middleware
export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = (req.headers['x-request-id'] as string) || uuidv4();
  req.headers['x-request-id'] = id;
  res.setHeader('X-Request-Id', id);
  next();
}

// Request logging middleware
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  const requestId = req.headers['x-request-id'] as string;

  // OWASP: Security Logging and Monitoring - Structured request logging
  // No logging of raw payloads, headers, or secrets
  logger.info('API_GATEWAY', 'REQUEST_RECEIVED', {
    correlationId: requestId,
    method: req.method,
    path: req.path,
    institutionId: req.auth?.institutionId,
  });

  // Log response on finish
  res.on('finish', () => {
    const duration = Date.now() - start;
    const severity = res.statusCode >= 400 ? 'warn' : 'info';
    
    logger.log(severity, 'API_GATEWAY', 'RESPONSE_SENT', {
      correlationId: requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      institutionId: req.auth?.institutionId,
    });
  });

  next();
}

// Standard rate limiter
export const standardRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Rate limit by institution if authenticated, otherwise by IP
    return req.auth?.institutionId || req.ip || 'unknown';
  },
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
        retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
      },
    });
  },
});

// Strict rate limiter for sensitive operations
export const strictRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.auth?.institutionId || req.ip || 'unknown',
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Rate limit exceeded for sensitive operation',
        retryAfter: 60,
      },
    });
  },
});

// shortcut: process-local reference state, replace with durable atomic storage before multi-replica operation.
const MAX_IDEMPOTENCY_KEYS = 10000;
const RETENTION_MS = 60 * 60 * 1000;
const idempotencyStore = new Map<string, {
  digest: string; timestamp: number; response?: string; status?: number;
}>();

function canonicalBody(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalBody).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalBody((value as Record<string, unknown>)[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function idempotency(req: Request, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) return next();
  const idempotencyKey = req.body?.idempotencyKey;
  if (!idempotencyKey) return next();
  if (!req.auth) return next(new AuthenticationError());
  if (typeof idempotencyKey !== 'string' || idempotencyKey.length > 128) {
    return next(new ApiError(400, 'INVALID_IDEMPOTENCY_KEY', 'Invalid idempotency key'));
  }
  const now = Date.now();
  for (const [key, entry] of idempotencyStore) {
    // Pending/unknown outcomes remain reserved: disconnection must not start another operation.
    if (entry.response !== undefined && now - entry.timestamp >= RETENTION_MS) idempotencyStore.delete(key);
  }
  const cacheKey = JSON.stringify([req.auth.institutionId, req.method, req.originalUrl, idempotencyKey]);
  const digest = createHash('sha256').update(canonicalBody(req.body)).digest('hex');
  const cached = idempotencyStore.get(cacheKey);
  if (cached) {
    if (cached.digest !== digest) return next(new ConflictError('Idempotency key was used with a different request'));
    if (cached.response === undefined) return next(new ConflictError('Idempotent operation is pending or its outcome is unknown'));
    res.setHeader('X-Idempotency-Replayed', 'true');
    res.status(cached.status!).type('application/json').send(cached.response);
    return;
  }
  if (idempotencyStore.size >= MAX_IDEMPOTENCY_KEYS) {
    return next(new ApiError(503, 'IDEMPOTENCY_CAPACITY', 'Idempotency capacity exhausted'));
  }
  const entry: { digest: string; timestamp: number; response?: string; status?: number } = { digest, timestamp: now };
  idempotencyStore.set(cacheKey, entry);
  const originalJson = res.json.bind(res);
  res.json = (body: unknown) => {
    entry.response = JSON.stringify(body);
    entry.status = res.statusCode;
    entry.timestamp = Date.now();
    return originalJson(body);
  };
  next();
}
