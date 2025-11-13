import { z } from 'genkit';
import Logger from '../../shared/utils/logger';
import { GenkitConfigManager } from '../../shared/configs/genkit-config';
import { 
  AITools, 
  WebCrawlerTools, 
  AIResponseCacheManager,
  ValidationUtils,
  ErrorHandler,
  RetryUtils,
  CommonSchemas
} from '../../shared/tools';

const logger = Logger.getInstance();
const aiTools = AITools.getInstance();
const crawlerTools = WebCrawlerTools.getInstance();
const cacheManager = AIResponseCacheManager.getInstance();
const validationUtils = ValidationUtils.getInstance();
const errorHandler = ErrorHandler.getInstance();
const retryUtils = RetryUtils.getInstance();

// Initialize Genkit AI instance
const genkitConfig = GenkitConfigManager.getInstance();
const ai = genkitConfig.getAI();

// Simple test flow to verify registration
export const testFlow = ai.defineFlow(
  {
    name: 'testFlow',
    inputSchema: z.object({
      message: z.string(),
    }),
    outputSchema: z.object({
      response: z.string(),
    }),
  },
  async (input: { message: string }) => {
    return {
      response: `Hello, ${input.message}!`,
    };
  }
);

// Enhanced input schemas with better validation
const CrawlTravelDataInputSchema = CommonSchemas.crawlRequest;
const ChatBoxInputSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty'),
  conversationId: z.string().optional(),
  context: z.object({
    userId: z.string().optional(),
    sessionId: z.string().optional(),
    previousMessages: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
      timestamp: z.date().optional(),
    })).optional(),
  }).optional(),
  options: z.object({
    maxResponseLength: z.number().optional(),
    temperature: z.number().min(0).max(2).optional(),
    includeContext: z.boolean().optional(),
    language: z.string().optional(),
    stream: z.boolean().optional(),
  }).optional(),
});

// Enhanced output schemas
const CrawlResultSchema = z.object({
  success: z.boolean(),
  data: z.object({
    id: z.string(),
    url: z.string(),
    title: z.string(),
    content: z.string(),
    metadata: z.object({
      author: z.string().optional(),
      publishedDate: z.date().optional(),
      tags: z.array(z.string()).optional(),
      categories: z.array(z.string()).optional(),
      images: z.array(z.string()).optional(),
      links: z.array(z.string()).optional(),
      wordCount: z.number().optional(),
      readingTime: z.number().optional(),
      language: z.string().optional(),
      country: z.string().optional(),
      region: z.string().optional(),
      crawledAt: z.date().optional(),
      statusCode: z.number().optional(),
      contentType: z.string().optional(),
      contentLength: z.number().optional(),
    }).optional(),
    processedAt: z.date().optional(),
  }).optional(),
  error: z.string().optional(),
  retryCount: z.number(),
  duration: z.number(),
});

const ChatBoxResultSchema = z.object({
  success: z.boolean(),
  response: z.string().optional(),
  conversationId: z.string().optional(),
  metadata: z.object({
    messageId: z.string().optional(),
    timestamp: z.string().datetime().optional(),
    responseLength: z.number().optional(),
    processingTime: z.number().optional(),
    model: z.string().optional(),
  }).optional(),
  error: z.string().optional(),
  duration: z.number(),
});

// Enhanced Crawl Travel Flow
export const crawFlow = ai.defineFlow(
  {
    name: 'crawlTravelData',
    inputSchema: CrawlTravelDataInputSchema,
    outputSchema: CrawlResultSchema,
  },
  async (input: z.infer<typeof CrawlTravelDataInputSchema>) => {
    const startTime = Date.now();
    const requestId = `crawl-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info('Starting enhanced crawl travel data workflow', {
      requestId,
      url: input.url,
      options: input.options,
    });

    try {
      // Validate input
      const validationResult = validationUtils.validateRequest(
        CrawlTravelDataInputSchema,
        input,
        'crawl-travel-data'
      );

      if (!validationResult.success) {
        throw errorHandler.createValidationError(
          'Invalid input for crawl travel data workflow',
          validationResult.details,
          requestId
        );
      }

      // Execute crawl with retry logic
      const result = await retryUtils.executeWithCrawlerRetry(
        async () => {
          return await crawlerTools.crawlWebsite(input.url, input.options);
        },
        `crawl-${requestId}`
      );

      logger.info('Enhanced crawl travel data workflow completed', {
        requestId,
        success: result.success,
        duration: Date.now() - startTime,
        retryCount: result.retryCount,
      });

      return result;
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        url: input.url,
        options: input.options,
      }, requestId);

      logger.error('Enhanced crawl travel data workflow failed', {
        requestId,
        error: appError.toJSON(),
        duration: Date.now() - startTime,
      });

      return {
        success: false,
        error: appError.message,
        retryCount: 0,
        duration: Date.now() - startTime,
      };
    }
  }
);

// Chat Box Flow
export const chatBoxFlow = ai.defineFlow(
  {
    name: 'chatBox',
    inputSchema: ChatBoxInputSchema,
    outputSchema: ChatBoxResultSchema,
  },
  async (input: z.infer<typeof ChatBoxInputSchema>) => {
    const startTime = Date.now();
    const requestId = `chat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const messageId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info('Starting chat box workflow', {
      requestId,
      messageId,
      messageLength: input.message.length,
      conversationId: input.conversationId,
      userId: input.context?.userId,
    });

    try {
      // Validate input
      const validationResult = validationUtils.validateRequest(
        ChatBoxInputSchema,
        input,
        'chat-box'
      );

      if (!validationResult.success) {
        throw errorHandler.createValidationError(
          'Invalid input for chat box workflow',
          validationResult.details,
          requestId
        );
      }

      // Check cache first
      const cacheKey = { 
        message: input.message, 
        conversationId: input.conversationId,
        context: input.context 
      };
      const cachedResult = cacheManager.getChatResponse(cacheKey);
      
      if (cachedResult) {
        logger.info('Using cached chat response', {
          requestId,
          messageId,
          cacheHit: true,
        });
        
        return {
          success: true,
          response: cachedResult.response,
          conversationId: cachedResult.conversationId,
          metadata: {
            messageId,
            timestamp: new Date().toISOString(),
            responseLength: cachedResult.response?.length || 0,
            processingTime: Date.now() - startTime,
            model: 'cached',
          },
          duration: Date.now() - startTime,
        };
      }

      // Execute chat with retry logic
      const result = await retryUtils.executeWithAIRetry(
        async () => {
          return await aiTools.chatWithAI({
            message: input.message,
            conversationId: input.conversationId,
            context: input.context,
            options: {
              maxResponseLength: input.options?.maxResponseLength || 10000,
              temperature: input.options?.temperature || 0.7,
              includeContext: input.options?.includeContext !== false,
              language: input.options?.language || 'English',
            },
          });
        },
        `chat-${requestId}`
      );

      // Cache the result
      if (result.success && result.response) {
        cacheManager.setChatResponse(cacheKey, {
          response: result.response,
          conversationId: result.conversationId,
        });
      }

      logger.info('Chat box workflow completed', {
        requestId,
        messageId,
        success: result.success,
        responseLength: result.response?.length || 0,
        duration: Date.now() - startTime,
        cacheHit: false,
      });

      return {
        success: result.success,
        response: result.response,
        conversationId: result.conversationId,
        metadata: {
          messageId,
          timestamp: new Date().toISOString(),
          responseLength: result.response?.length || 0,
          processingTime: Date.now() - startTime,
          model: 'genkit-ai',
        },
        error: result.error,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        messageLength: input.message.length,
        conversationId: input.conversationId,
        context: input.context,
      }, requestId);

      logger.error('Chat box workflow failed', {
        requestId,
        messageId,
        error: appError.toJSON(),
        duration: Date.now() - startTime,
      });

      return {
        success: false,
        error: appError.message,
        metadata: {
          messageId,
          timestamp: new Date().toISOString(),
          processingTime: Date.now() - startTime,
        },
        duration: Date.now() - startTime,
      };
    }
  }
);

// New Flow: Batch Crawl Multiple URLs
export const batchCrawlFlow = ai.defineFlow(
  {
    name: 'batchCrawl',
    inputSchema: CommonSchemas.batchCrawlRequest,
    outputSchema: z.object({
      success: z.boolean(),
      results: z.array(CrawlResultSchema),
      summary: z.object({
        totalUrls: z.number(),
        successfulCrawls: z.number(),
        failedCrawls: z.number(),
        averageDuration: z.number(),
      }),
      error: z.string().optional(),
      duration: z.number(),
    }),
  },
  async (input: z.infer<typeof CommonSchemas.batchCrawlRequest>) => {
    const startTime = Date.now();
    const requestId = `batch-crawl-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info('Starting batch crawl workflow', {
      requestId,
      urlCount: input.urls.length,
      options: input.options,
    });

    try {
      // Validate input
      const validationResult = validationUtils.validateRequest(
        CommonSchemas.batchCrawlRequest,
        input,
        'batch-crawl'
      );

      if (!validationResult.success) {
        throw errorHandler.createValidationError(
          'Invalid input for batch crawl workflow',
          validationResult.details,
          requestId
        );
      }

      // Execute batch crawl
      const results = await crawlerTools.crawlMultipleWebsites(input.urls, input.options);

      // Calculate summary
      const successfulCrawls = results.filter(r => r.success).length;
      const failedCrawls = results.filter(r => !r.success).length;
      const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);
      const averageDuration = results.length > 0 ? totalDuration / results.length : 0;

      const result = {
        success: true,
        results,
        summary: {
          totalUrls: input.urls.length,
          successfulCrawls,
          failedCrawls,
          averageDuration,
        },
        duration: Date.now() - startTime,
      };

      logger.info('Batch crawl workflow completed', {
        requestId,
        success: result.success,
        summary: result.summary,
        duration: result.duration,
      });

      return result;
    } catch (error) {
      const appError = errorHandler.handleError(error as Error, {
        urlCount: input.urls.length,
        options: input.options,
      }, requestId);

      logger.error('Batch crawl workflow failed', {
        requestId,
        error: appError.toJSON(),
        duration: Date.now() - startTime,
      });

      return {
        success: false,
        results: [],
        summary: {
          totalUrls: input.urls.length,
          successfulCrawls: 0,
          failedCrawls: input.urls.length,
          averageDuration: 0,
        },
        error: appError.message,
        duration: Date.now() - startTime,
      };
    }
  }
);

// Export all flows
export const flows = {
  testFlow,
  crawFlow,
  chatBoxFlow,
  batchCrawlFlow,
};
