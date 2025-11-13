import { Request, Response, NextFunction } from 'express';
import * as admin from 'firebase-admin';
import ConfigManager from '../configs/app-config';
import Logger from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: admin.auth.DecodedIdToken;
  requestId: string;
}

export class FirebaseAuthMiddleware {
  private static logger = Logger.getInstance();
  private static firebaseApp: admin.app.App | null = null;

  public static initializeFirebase(): void {
    try {
      const config = ConfigManager.getInstance().getConfig();
      
      if (!config.firebase) {
        this.logger.warn('Firebase configuration not found. Authentication will be disabled.');
        return;
      }

      // Initialize Firebase Admin SDK
      if (!admin.apps.length) {
        this.firebaseApp = admin.initializeApp({
          credential: admin.credential.cert({
            projectId: config.firebase.projectId,
            privateKey: config.firebase.privateKey,
            clientEmail: config.firebase.clientEmail,
          }),
          projectId: config.firebase.projectId,
        });

        this.logger.info('Firebase Admin SDK initialized successfully', {
          projectId: config.firebase.projectId,
        });
      } else {
        this.firebaseApp = admin.app();
        this.logger.info('Firebase Admin SDK already initialized');
      }
    } catch (error) {
      this.logger.error('Failed to initialize Firebase Admin SDK', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  public static async verifyToken(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized',
          message: 'No valid authorization token provided',
          requestId: req.requestId,
        });
        return;
      }

      const token = authHeader.split('Bearer ')[1];
      
      if (!this.firebaseApp) {
        this.logger.warn('Firebase not initialized, skipping token verification', {
          requestId: req.requestId,
        });
        next();
        return;
      }

      try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        req.user = decodedToken;
        
        this.logger.debug('Token verified successfully', {
          requestId: req.requestId,
          uid: decodedToken.uid,
          email: decodedToken.email,
        });
        
        next();
      } catch (tokenError) {
        this.logger.warn('Token verification failed', {
          requestId: req.requestId,
          error: tokenError instanceof Error ? tokenError.message : 'Unknown error',
        });
        
        res.status(401).json({
          success: false,
          error: 'Unauthorized',
          message: 'Invalid or expired token',
          requestId: req.requestId,
        });
      }
    } catch (error) {
      this.logger.error('Authentication middleware error', {
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Authentication service error',
        requestId: req.requestId,
      });
    }
  }

  public static async verifyTokenOptional(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        // No token provided, continue without authentication
        this.logger.debug('No authorization token provided, continuing without authentication', {
          requestId: req.requestId,
        });
        next();
        return;
      }

      const token = authHeader.split('Bearer ')[1];
      
      if (!this.firebaseApp) {
        this.logger.warn('Firebase not initialized, skipping token verification', {
          requestId: req.requestId,
        });
        next();
        return;
      }

      try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        req.user = decodedToken;
        
        this.logger.debug('Optional token verified successfully', {
          requestId: req.requestId,
          uid: decodedToken.uid,
          email: decodedToken.email,
        });
        
        next();
      } catch (tokenError) {
        this.logger.warn('Optional token verification failed, continuing without authentication', {
          requestId: req.requestId,
          error: tokenError instanceof Error ? tokenError.message : 'Unknown error',
        });
        
        // Continue without authentication for optional verification
        next();
      }
    } catch (error) {
      this.logger.error('Optional authentication middleware error', {
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      // Continue without authentication for optional verification
      next();
    }
  }

  public static requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required',
        requestId: req.requestId,
      });
      return;
    }
    next();
  }

  public static requireRole(role: string) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized',
          message: 'Authentication required',
          requestId: req.requestId,
        });
        return;
      }

      const userRoles = req.user.customClaims?.roles as string[] || [];
      
      if (!userRoles.includes(role)) {
        res.status(403).json({
          success: false,
          error: 'Forbidden',
          message: `Role '${role}' required`,
          requestId: req.requestId,
        });
        return;
      }

      next();
    };
  }

  public static getFirebaseApp(): admin.app.App | null {
    return this.firebaseApp;
  }
}
