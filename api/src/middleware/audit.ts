import { randomUUID } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { logAuditEvent } from '../utils/logger.js';

/**
 * Middleware to log API requests for audit purposes
 */
export const auditMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  const supplied = req.headers['x-correlation-id'];
  const correlationId = typeof supplied === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(supplied)
    ? supplied
    : randomUUID();

  res.setHeader('X-Correlation-Id', correlationId);

  // Add correlation ID to request for use in handlers
  (req as any).correlationId = correlationId;

  // Log the incoming request
  logAuditEvent({
    action: 'API_REQUEST_RECEIVED',
    actor: req.auth?.institutionId || 'anonymous',
    resource: 'api',
    resourceId: correlationId,
    details: {
      method: req.method,
      path: req.path,
    },
    result: 'success',
  }, { correlationId });

  // Log the response when it's finished
  res.on('finish', () => {
    const duration = Date.now() - startTime;

    logAuditEvent({
      action: 'API_REQUEST_COMPLETED',
      actor: req.auth?.institutionId || 'anonymous',
      resource: 'api',
      resourceId: correlationId,
      details: {
        method: req.method,
        statusCode: res.statusCode,
        duration,
      },
      result: res.statusCode >= 400 ? 'failure' : 'success',
    }, { correlationId });
  });

  // Log errors
  res.on('error', (error) => {
    const duration = Date.now() - startTime;

    logAuditEvent({
      action: 'API_REQUEST_ERROR',
      actor: req.auth?.institutionId || 'anonymous',
      resource: 'api',
      resourceId: correlationId,
      details: {
        method: req.method,
        error: error.message,
        duration,
      },
      result: 'failure',
      errorMessage: error.message,
    }, { correlationId });
  });

  next();
};

/**
 * Middleware to log authentication events
 */
export const authAuditMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.auth) {
    logAuditEvent({
      action: 'AUTHENTICATION_SUCCESS',
      actor: req.auth!.institutionId,
      resource: 'auth',
      resourceId: getCorrelationId(req),
      details: {
        method: req.method,
      },
      result: 'success',
    });
  }

  next();
};

/**
 * Helper function to get correlation ID from request
 */
export const getCorrelationId = (req: Request): string => {
  return (req as any).correlationId || randomUUID();
};

/**
 * Helper function to get user ID from request
 */
export const getUserId = (req: Request): string | undefined => {
  return req.auth?.institutionId;
};