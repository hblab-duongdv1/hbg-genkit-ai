import { Request, Response, NextFunction } from 'express';
import { 
  crawFlow, 
  chatBoxFlow,
  batchCrawlFlow,
  flows
} from '../../application/workflows/genkit-workflows';
import Logger from '../../shared/utils/logger';
import { RequestWithId } from '../middleware/middleware';
import { 
  ValidationUtils, 
  ErrorHandler, 
  ErrorResponseFormatter,
  CommonSchemas
} from '../../shared/tools';

const logger = Logger.getInstance();
const validationUtils = ValidationUtils.getInstance();
const errorHandler = ErrorHandler.getInstance();
const errorFormatter = ErrorResponseFormatter.getInstance();

export class CrawController {
  /**
   * @swagger
   * /api/v1/travel/crawl:
   *   post:
   *     summary: Crawl a single travel website
   *     description: Crawl and analyze a single travel website using AI-powered content extraction
   *     tags: [Crawling]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CrawlRequest'
   *     responses:
   *       200:
   *         description: Successfully crawled the website
   *         content:
   *           application/json:
   *             schema:
   *               allOf:
   *                 - $ref: '#/components/schemas/SuccessResponse'
   *                 - type: object
   *                   properties:
   *                     data:
   *                       type: object
   *                       properties:
   *                         url:
   *                           type: string
   *                           example: "https://example-travel-site.com"
   *                         title:
   *                           type: string
   *                           example: "Amazing Travel Destinations"
   *                         content:
   *                           type: string
   *                           example: "Discover beautiful places..."
   *                         images:
   *                           type: array
   *                           items:
   *                             type: string
   *                         links:
   *                           type: array
   *                           items:
   *                             type: string
   *                         metadata:
   *                           type: object
   *                     duration:
   *                       type: number
   *                       example: 2.5
   *                     retryCount:
   *                       type: integer
   *                       example: 1
   *       400:
   *         description: Bad request - validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  public crawl = async (req: RequestWithId, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requestId = req.requestId;
      
      // Validate request body
      const validationResult = validationUtils.validateRequest(
        CommonSchemas.crawlRequest,
        req.body,
        'crawl-travel-website'
      );

      if (!validationResult.success) {
        res.status(400).json(errorFormatter.formatValidationErrorResponse(
          validationResult.details,
          requestId
        ));
        return;
      }

      const { url, options } = validationResult.data;

      logger.info('Crawl request received', {
        requestId,
        url,
        options,
      });

      // Execute crawl flow
      const result = await crawFlow({
        url,
        options: options ? {
          includeImages: options.includeImages ?? false,
          includeLinks: options.includeLinks ?? false,
          maxRetries: options.maxRetries ?? 3,
          timeout: options.timeout ?? 30000,
          followRedirects: options.followRedirects ?? true,
          maxRedirects: options.maxRedirects ?? 5,
          rateLimitDelay: options.rateLimitDelay ?? 1000,
          userAgent: options.userAgent,
        } : {},
      });

      if (result.success) {
        res.status(200).json({
          success: true,
          data: result.data,
          requestId,
          duration: result.duration,
          retryCount: result.retryCount,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
          requestId,
          duration: result.duration,
          retryCount: result.retryCount,
        });
      }
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        body: req.body,
      }, req.requestId);

      logger.error('Crawl controller error', {
        requestId: req.requestId,
        error: appError.toJSON(),
      });

      res.status(500).json(errorFormatter.formatErrorResponse(appError));
    }
  };

  /**
   * @swagger
   * /api/v1/travel/chat:
   *   post:
   *     summary: Chat with AI assistant
   *     description: Send a message to the AI assistant and get a response. Supports both streaming and non-streaming responses.
   *     tags: [Chat]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ChatRequest'
   *     responses:
   *       200:
   *         description: Successfully received AI response
   *         content:
   *           application/json:
   *             schema:
   *               allOf:
   *                 - $ref: '#/components/schemas/SuccessResponse'
   *                 - type: object
   *                   properties:
   *                     data:
   *                       type: object
   *                       properties:
   *                         response:
   *                           type: string
   *                           example: "I'd be happy to help you with travel information..."
   *                         conversationId:
   *                           type: string
   *                           example: "conv_123456789"
   *                         metadata:
   *                           type: object
   *                           properties:
   *                             tokensUsed:
   *                               type: integer
   *                             model:
   *                               type: string
   *                     duration:
   *                       type: number
   *                       example: 1.2
   *       400:
   *         description: Bad request - validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  // Chat with AI endpoint
  public chatWithAI = async (req: RequestWithId, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requestId = req.requestId;
      
      console.log('Chat request received', req);
      
      // Validate request body
      const validationResult = validationUtils.validateRequest(
        CommonSchemas.chatRequest,
        req.body,
        'chat-with-ai'
      );

      if (!validationResult.success) {
        res.status(400).json(errorFormatter.formatValidationErrorResponse(
          validationResult.details,
          requestId
        ));
        return;
      }

      const { message, conversationId, context, options } = validationResult.data;

      logger.info('Chat request received', {
        requestId,
        messageLength: message.length,
        conversationId,
        userId: context?.userId,
        stream: options?.stream || false,
      });

      // Handle streaming response
      if (options?.stream) {
        await this.handleStreamingChat(req, res, message, conversationId, context, options, requestId);
        return;
      }

      // Execute chat flow (non-streaming)
      const result = await chatBoxFlow({
        message,
        conversationId,
        context,
        options,
      });

      logger.info('Chat request completed', {
        requestId,
        success: result.success,
        responseLength: result.response?.length || 0,
        duration: result.duration,
      });

      if (result.success) {
        res.status(200).json({
          success: true,
          data: {
            response: result.response,
            conversationId: result.conversationId,
            metadata: result.metadata,
          },
          requestId,
          duration: result.duration,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
          requestId,
          duration: result.duration,
        });
      }
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        body: req.body,
      }, req.requestId);

      logger.error('Chat controller error', {
        requestId: req.requestId,
        error: appError.toJSON(),
      });

      res.status(500).json(errorFormatter.formatErrorResponse(appError));
    }
  };

  // Handle streaming chat response
  private handleStreamingChat = async (
    req: RequestWithId,
    res: Response,
    message: string,
    conversationId: string | undefined,
    context: any,
    options: any,
    requestId: string
  ): Promise<void> => {
    try {
      // Set headers for streaming
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Request-ID', requestId);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

      // Execute streaming chat flow
      const result = await chatBoxFlow({
        message,
        conversationId,
        context,
        options: {
          ...options,
          stream: true,
        },
      });

      if (result.success && result.response) {
        // Stream the response in chunks
        const responseText = result.response;
        const chunkSize = 50; // Characters per chunk
        
        for (let i = 0; i < responseText.length; i += chunkSize) {
          const chunk = responseText.slice(i, i + chunkSize);
          res.write(chunk);
          
          // Add a small delay to simulate streaming
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        
        res.end();
        
        logger.info('Streaming chat completed', {
          requestId,
          responseLength: responseText.length,
          duration: result.duration,
        });
      } else {
        res.status(500).write(`Error: ${result.error || 'Unknown error occurred'}`);
        res.end();
      }
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        body: req.body,
      }, requestId);

      logger.error('Streaming chat error', {
        requestId,
        error: appError.toJSON(),
      });

      res.status(500).write(`Error: ${appError.message}`);
      res.end();
    }
  };


  /**
   * @swagger
   * /api/v1/travel/batch-crawl:
   *   post:
   *     summary: Batch crawl multiple travel websites
   *     description: Crawl and analyze multiple travel websites concurrently using AI-powered content extraction
   *     tags: [Crawling]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/BatchCrawlRequest'
   *     responses:
   *       200:
   *         description: Successfully crawled all websites
   *         content:
   *           application/json:
   *             schema:
   *               allOf:
   *                 - $ref: '#/components/schemas/SuccessResponse'
   *                 - type: object
   *                   properties:
   *                     data:
   *                       type: object
   *                       properties:
   *                         results:
   *                           type: array
   *                           items:
   *                             type: object
   *                             properties:
   *                               url:
   *                                 type: string
   *                               success:
   *                                 type: boolean
   *                               data:
   *                                 type: object
   *                               error:
   *                                 type: string
   *                         summary:
   *                           type: object
   *                           properties:
   *                             total:
   *                               type: integer
   *                             successful:
   *                               type: integer
   *                             failed:
   *                               type: integer
   *                             duration:
   *                               type: number
   *                     duration:
   *                       type: number
   *                       example: 5.8
   *       400:
   *         description: Bad request - validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  // New endpoint: Batch crawl multiple URLs
  public batchCrawlTravel = async (req: RequestWithId, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requestId = req.requestId;
      
      // Validate request body
      const validationResult = validationUtils.validateRequest(
        CommonSchemas.batchCrawlRequest,
        req.body,
        'batch-crawl-websites'
      );

      if (!validationResult.success) {
        res.status(400).json(errorFormatter.formatValidationErrorResponse(
          validationResult.details,
          requestId
        ));
        return;
      }

      const { urls, options } = validationResult.data;

      logger.info('Batch crawl request received', {
        requestId,
        urlCount: urls.length,
        options,
      });

      // Execute batch crawl flow
      const result = await batchCrawlFlow({
        urls,
        options: options ? {
          includeImages: options.includeImages ?? false,
          includeLinks: options.includeLinks ?? false,
          maxRetries: options.maxRetries ?? 3,
          timeout: options.timeout ?? 30000,
          followRedirects: options.followRedirects ?? true,
          maxRedirects: options.maxRedirects ?? 5,
          rateLimitDelay: options.rateLimitDelay ?? 1000,
          userAgent: options.userAgent,
        } : {},
      });

      if (result.success) {
        res.status(200).json({
          success: true,
          data: {
            results: result.results,
            summary: result.summary,
          },
          requestId,
          duration: result.duration,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
          requestId,
          duration: result.duration,
        });
      }
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        body: req.body,
      }, req.requestId);

      logger.error('Batch crawl controller error', {
        requestId: req.requestId,
        error: appError.toJSON(),
      });

      res.status(500).json(errorFormatter.formatErrorResponse(appError));
    }
  };
}