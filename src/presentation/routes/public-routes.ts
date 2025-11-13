import { Router } from 'express';
import { AppController } from '../controllers/app-controller';
import { CrawController } from '../controllers/craw-controller';
import { ChatController } from '../controllers/chat-controller';
import { MiddlewareManager } from '../middleware/middleware';
// import { FirebaseAuthMiddleware } from '../../shared/middleware/firebase-auth';

const router = Router();
const appController = new AppController();
const chatController = new ChatController();
const crawController = new CrawController();

// Apply middleware
router.use(MiddlewareManager.requestIdMiddleware as any);
router.use(MiddlewareManager.corsMiddleware);
router.use(MiddlewareManager.securityMiddleware);
router.use(MiddlewareManager.rateLimitMiddleware as any);

// Health check endpoint (no auth required)
router.get('/health', (req, res, next) => appController.getHealth(req as any, res, next) as any);

// Get available flows endpoint (no auth required)
router.get('/flows', (req, res, next) => appController.getFlows(req as any, res, next) as any);

// Protected endpoints - require authentication
// router.use(FirebaseAuthMiddleware.verifyTokenOptional as any);

// Travel data endpoints (optional auth - can work with or without authentication)
router.post('/crawl', (req, res, next) => crawController.crawl(req as any, res, next) as any);
router.post('/batch-crawl', (req, res, next) => crawController.batchCrawlTravel(req as any, res, next) as any);

// Chat with AI endpoint (optional auth - can work with or without authentication)
router.post('/chat', (req, res, next) => chatController.chatWithAI(req as any, res, next) as any);

export default router;
