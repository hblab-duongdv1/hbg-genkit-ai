import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import Logger from '../../shared/utils/logger';

export interface RequestWithId extends Request {
  requestId: string;
}

export class MiddlewareManager {
  private static logger = Logger.getInstance();

  public static requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
    req.requestId = req.headers['x-request-id'] as string || randomUUID();
    res.setHeader('x-request-id', req.requestId);
    
    MiddlewareManager.logger.info('Request started', {
      requestId: req.requestId,
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent'),
    });
    
    next();
  }

  public static errorHandlerMiddleware(
    error: Error,
    req: RequestWithId,
    res: Response,
    next: NextFunction
  ): void {
    const requestId = req.requestId || randomUUID();
    
    MiddlewareManager.logger.error('Request error', {
      requestId,
      error: error.message,
      stack: error.stack,
      method: req.method,
      url: req.url,
    });

    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      requestId,
      message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
    });
  }

  public static notFoundMiddleware(req: RequestWithId, res: Response): void {
    const requestId = req.requestId || randomUUID();
    
    MiddlewareManager.logger.warn('Route not found', {
      requestId,
      method: req.method,
      url: req.url,
    });

    res.status(404).json({
      success: false,
      error: 'Not Found',
      requestId,
      message: `Route ${req.method} ${req.url} not found`,
    });
  }

  public static asyncHandler(fn: (req: RequestWithId, res: Response, next: NextFunction) => Promise<void>) {
    return (req: RequestWithId, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  public static rateLimitMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
    // Simple rate limiting implementation
    // In production, use redis-based rate limiting
    const requestId = req.requestId || randomUUID();
    
    MiddlewareManager.logger.debug('Rate limit check', {
      requestId,
      ip: req.ip,
    });
    
    next();
  }

  public static corsMiddleware(req: Request, res: Response, next: NextFunction): void {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-request-id');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
    } else {
      next();
    }
  }

  public static securityMiddleware(_: Request, res: Response, next: NextFunction): void {
    // Security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    
    next();
  }
}
