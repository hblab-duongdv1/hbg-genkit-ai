import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { MiddlewareManager } from './presentation/middleware/middleware';
import { FirebaseAuthMiddleware } from './shared/middleware/firebase-auth';
import travelRoutes from './presentation/routes/public-routes';
import protectedRoutes from './presentation/routes/protected-routes';
import ConfigManager from './shared/configs/app-config';
import { GenkitConfigManager } from './shared/configs/genkit-config';
import Logger from './shared/utils/logger';
import { connectionPromise, database } from './infrastructure/services/database-connection';
import { swaggerSpec } from './shared/configs/swagger-config';
// Import flows to register them with Genkit
import './application/workflows/genkit-workflows';

class Application {
  private app: express.Application;
  private config = ConfigManager.getInstance().getConfig();
  private logger = Logger.getInstance();

  constructor() {
    this.app = express();
    this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.initializeConfig();
    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private async initializeConfig(): Promise<void> {
    try {
      GenkitConfigManager.getInstance(); // Initialize Genkit
      FirebaseAuthMiddleware.initializeFirebase(); // Initialize Firebase Auth
      
      // Initialize MongoDB connection
      await connectionPromise({
        mongoUri: this.config.mongodb.url,
        dbName: this.config.mongodb.database,
      });
      
      this.logger.info('Application configuration initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize configuration', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  private initializeMiddleware(): void {
    // Security middleware
    this.app.use(helmet());
    
    // CORS middleware
    this.app.use(cors({
      origin: process.env.NODE_ENV === 'production' ? false : true,
      credentials: true,
    }));

    // Request parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Logging middleware
    this.app.use(morgan('combined', {
      stream: {
        write: (message: string) => {
          this.logger.info(message.trim());
        },
      },
    }));

    // Request ID middleware
    this.app.use(MiddlewareManager.requestIdMiddleware as any);
  }

  private initializeRoutes(): void {
    // Swagger documentation
    this.app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
      explorer: true,
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'HBG Genkit AI API Documentation',
    }));

    // API routes
    this.app.use('/api/v1/travel', travelRoutes);
    this.app.use('/api/v1/protected', protectedRoutes);

    /**
     * @swagger
     * /:
     *   get:
     *     summary: Application status and information
     *     description: Get comprehensive information about the HBG Genkit AI service including health status, features, and available endpoints
     *     tags: [Health]
     *     responses:
     *       200:
     *         description: Application information retrieved successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                   example: true
     *                 message:
     *                   type: string
     *                   example: "HBG Genkit AI Service - Enhanced with Advanced Tools"
     *                 version:
     *                   type: string
     *                   example: "2.0.0"
     *                 database:
     *                   type: object
     *                   properties:
     *                     status:
     *                       type: string
     *                       example: "connected"
     *                     connections:
     *                       type: integer
     *                       example: 1
     *                     details:
     *                       type: object
     *                 features:
     *                   type: array
     *                   items:
     *                     type: string
     *                   example: ["AI-powered content analysis", "Advanced web crawling with retry logic"]
     *                 endpoints:
     *                   type: object
     *                   properties:
     *                     health:
     *                       type: string
     *                       example: "/api/v1/travel/health"
     *                     flows:
     *                       type: string
     *                       example: "/api/v1/travel/flows"
     *                     crawl:
     *                       type: string
     *                       example: "/api/v1/travel/crawl"
     *                     chat:
     *                       type: string
     *                       example: "/api/v1/travel/chat"
     *                     batchCrawl:
     *                       type: string
     *                       example: "/api/v1/travel/batch-crawl"
     *                     protected:
     *                       type: object
     *                 documentation:
     *                   type: object
     *                   properties:
     *                     github:
     *                       type: string
     *                       example: "https://github.com/hbg-team/hbg-genkit-ai"
     *                     apiDocs:
     *                       type: string
     *                       example: "/api/v1/travel/flows"
     *                     swagger:
     *                       type: string
     *                       example: "/api-docs"
     *       500:
     *         description: Internal server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    // Root endpoint
    this.app.get('/', async (req, res) => {
      try {
        const dbHealth = await database.healthCheck();
        const connections = database.getConnections();
        
        res.json({
          success: true,
          message: 'HBG Genkit AI Service - Enhanced with Advanced Tools',
          version: '2.0.0',
          database: {
            status: dbHealth ? 'connected' : 'disconnected',
            connections: Object.keys(connections).length,
            details: connections,
          },
          features: [
            'AI-powered content analysis',
            'Advanced web crawling with retry logic',
            'Intelligent caching system',
            'Comprehensive error handling',
            'Batch processing capabilities',
            'Multi-language translation',
            'Real-time flow monitoring',
            'MongoDB integration',
          ],
          endpoints: {
            health: '/api/v1/travel/health',
            flows: '/api/v1/travel/flows',
            crawl: '/api/v1/travel/crawl',
            chat: '/api/v1/travel/chat',
            batchCrawl: '/api/v1/travel/batch-crawl',
            protected: {
              profile: '/api/v1/protected/profile',
              adminUsers: '/api/v1/protected/admin/users',
              secureAction: '/api/v1/protected/secure-action',
            },
          },
          documentation: {
            github: 'https://github.com/hbg-team/hbg-genkit-ai',
            apiDocs: '/api/v1/travel/flows',
            swagger: '/api-docs',
          },
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: 'Error retrieving application status',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    /**
     * @swagger
     * /health/database:
     *   get:
     *     summary: Database health check
     *     description: Check the health status of the MongoDB database connection
     *     tags: [Health]
     *     responses:
     *       200:
     *         description: Database health status retrieved successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                   example: true
     *                 healthy:
     *                   type: boolean
     *                   example: true
     *                 connections:
     *                   type: object
     *                   description: Database connection details
     *                 timestamp:
     *                   type: string
     *                   format: date-time
     *                   example: "2024-01-01T00:00:00.000Z"
     *       500:
     *         description: Database health check failed
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                   example: false
     *                 healthy:
     *                   type: boolean
     *                   example: false
     *                 error:
     *                   type: string
     *                   example: "Database connection failed"
     *                 timestamp:
     *                   type: string
     *                   format: date-time
     */
    // Database health check endpoint
    this.app.get('/health/database', async (req, res) => {
      try {
        const isHealthy = await database.healthCheck();
        const connections = database.getConnections();
        
        res.json({
          success: true,
          healthy: isHealthy,
          connections: connections,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          healthy: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
        });
      }
    });

    this.logger.info('Routes initialized successfully');
  }

  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use(MiddlewareManager.notFoundMiddleware as any);

    // Global error handler
    this.app.use(MiddlewareManager.errorHandlerMiddleware as any);
  }

  public start(): void {
    const port = this.config.port;
    
    this.app.listen(port, () => {
      this.logger.info('Application started successfully', {
        port,
        environment: this.config.nodeEnv,
        version: '1.0.0',
      });
      
      console.log(`🚀 HBG Genkit AI Service is running on port ${port}`);
      console.log(`📊 Health check: http://localhost:${port}/api/v1/travel/health`);
      console.log(`📚 Swagger API docs: http://localhost:${port}/api-docs`);
      console.log(`🌐 API documentation: http://localhost:${port}/`);
    });
  }

  public getApp(): express.Application {
    return this.app;
  }
}

// Start the application
const startApp = async () => {
  try {
    const app = new Application();
    app.start();
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
};

startApp();

export default Application;
