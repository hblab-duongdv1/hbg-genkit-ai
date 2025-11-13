import { z } from 'zod';
import Logger from '../utils/logger';

const logger = Logger.getInstance();

// Base validation schemas
export const BaseValidationSchemas = {
  // URL validation
  url: z.string().url('Invalid URL format'),
  
  // Text validation
  text: z.string().min(1, 'Text cannot be empty'),
  textMin: (min: number) => z.string().min(min, `Text must be at least ${min} characters`),
  textMax: (max: number) => z.string().max(max, `Text must be at most ${max} characters`),
  
  // Number validation
  positiveNumber: z.number().positive('Number must be positive'),
  nonNegativeNumber: z.number().min(0, 'Number must be non-negative'),
  numberRange: (min: number, max: number) => 
    z.number().min(min, `Number must be at least ${min}`).max(max, `Number must be at most ${max}`),
  
  // Date validation
  date: z.date(),
  dateString: z.string().datetime('Invalid date format'),
  
  // Language codes
  languageCode: z.string().length(2, 'Language code must be 2 characters'),
  
  // Email validation
  email: z.string().email('Invalid email format'),
  
  // UUID validation
  uuid: z.string().uuid('Invalid UUID format'),
};

// Travel-specific validation schemas
export const TravelValidationSchemas = {
  // Crawler options
  crawlerOptions: z.object({
    includeImages: z.boolean().optional().default(false),
    includeLinks: z.boolean().optional().default(false),
    maxRetries: BaseValidationSchemas.numberRange(1, 10).optional().default(3),
    timeout: BaseValidationSchemas.numberRange(1000, 60000).optional().default(30000),
    userAgent: z.string().optional(),
    followRedirects: z.boolean().optional().default(true),
    maxRedirects: BaseValidationSchemas.numberRange(0, 10).optional().default(5),
    rateLimitDelay: BaseValidationSchemas.numberRange(0, 5000).optional().default(1000),
  }),

  // AI options
  aiOptions: z.object({
    maxTokens: BaseValidationSchemas.numberRange(1, 8192).optional().default(1000),
    temperature: BaseValidationSchemas.numberRange(0, 2).optional().default(0.7),
    model: z.string().optional().default('gemini-2.5-flash'),
    language: BaseValidationSchemas.languageCode.optional().default('en'),
  }),

  // Summarization options
  summarizationOptions: z.object({
    maxLength: BaseValidationSchemas.numberRange(50, 2000).optional().default(500),
    includeKeyPoints: z.boolean().optional().default(true),
    analyzeSentiment: z.boolean().optional().default(true),
    language: BaseValidationSchemas.languageCode.optional().default('en'),
    focus: z.string().optional().default('travel'),
  }),

  // Analysis options
  analysisOptions: z.object({
    generateSummary: z.boolean().optional().default(true),
    extractKeyPoints: z.boolean().optional().default(true),
    analyzeSentiment: z.boolean().optional().default(true),
    categorizeContent: z.boolean().optional().default(true),
    extractDestinations: z.boolean().optional().default(true),
    extractActivities: z.boolean().optional().default(true),
    extractTips: z.boolean().optional().default(true),
    extractRecommendations: z.boolean().optional().default(true),
  }),

  // Chat options
  chatOptions: z.object({
    maxResponseLength: BaseValidationSchemas.numberRange(50, 100000).optional().default(1000),
    temperature: BaseValidationSchemas.numberRange(0, 2).optional().default(0.7),
    includeContext: z.boolean().optional().default(true),
    language: BaseValidationSchemas.languageCode.optional().default('en'),
    stream: z.boolean().optional().default(false),
  }),
};

// Request validation schemas
export const RequestValidationSchemas = {
  // Crawl request
  crawlRequest: z.object({
    url: BaseValidationSchemas.url,
    options: TravelValidationSchemas.crawlerOptions.optional(),
  }),

  // Summary request
  summaryRequest: z.object({
    content: BaseValidationSchemas.textMin(10),
    options: TravelValidationSchemas.summarizationOptions.optional(),
  }),

  // Analysis request
  analysisRequest: z.object({
    url: BaseValidationSchemas.url,
    analysisOptions: TravelValidationSchemas.analysisOptions.optional(),
  }),

  // Translation request
  translationRequest: z.object({
    content: BaseValidationSchemas.textMin(1),
    options: z.object({
      targetLanguage: BaseValidationSchemas.languageCode,
      sourceLanguage: BaseValidationSchemas.languageCode.optional(),
      preserveFormatting: z.boolean().optional().default(true),
      context: z.string().optional().default('travel'),
    }),
  }),

  // Batch crawl request
  batchCrawlRequest: z.object({
    urls: z.array(BaseValidationSchemas.url).min(1, 'At least one URL is required').max(50, 'Maximum 50 URLs allowed'),
    options: TravelValidationSchemas.crawlerOptions.optional(),
  }),

  // Text generation request
  textGenerationRequest: z.object({
    prompt: BaseValidationSchemas.textMin(1),
    options: TravelValidationSchemas.aiOptions.optional(),
  }),

  // Chat request
  chatRequest: z.object({
    message: BaseValidationSchemas.textMin(1),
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
    options: TravelValidationSchemas.chatOptions.optional(),
  }),
};

// Response validation schemas
export const ResponseValidationSchemas = {
  // Base response
  baseResponse: z.object({
    success: z.boolean(),
    requestId: z.string().optional(),
    duration: z.number().optional(),
  }),

  // Success response
  successResponse: z.object({
    success: z.literal(true),
    data: z.any(),
    requestId: z.string().optional(),
    duration: z.number().optional(),
  }),

  // Error response
  errorResponse: z.object({
    success: z.literal(false),
    error: z.string(),
    requestId: z.string().optional(),
    duration: z.number().optional(),
    details: z.any().optional(),
  }),

  // Crawl response
  crawlResponse: z.object({
    success: z.boolean(),
    data: z.object({
      id: BaseValidationSchemas.uuid,
      url: BaseValidationSchemas.url,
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
        language: BaseValidationSchemas.languageCode.optional(),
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
  }),

  // Summary response
  summaryResponse: z.object({
    success: z.boolean(),
    summary: z.string().optional(),
    keyPoints: z.array(z.string()).optional(),
    sentiment: z.enum(['positive', 'negative', 'neutral']).optional(),
    confidence: z.number().optional(),
    error: z.string().optional(),
    duration: z.number(),
  }),

  // Analysis response
  analysisResponse: z.object({
    success: z.boolean(),
    analysis: z.object({
      summary: z.string().optional(),
      keyPoints: z.array(z.string()).optional(),
      sentiment: z.enum(['positive', 'negative', 'neutral']).optional(),
      categories: z.array(z.string()).optional(),
      destinations: z.array(z.string()).optional(),
      activities: z.array(z.string()).optional(),
      tips: z.array(z.string()).optional(),
      recommendations: z.array(z.string()).optional(),
      confidence: z.number().optional(),
    }).optional(),
    error: z.string().optional(),
    duration: z.number(),
  }),
};

// Validation utility class
export class ValidationUtils {
  private static instance: ValidationUtils;

  private constructor() {}

  public static getInstance(): ValidationUtils {
    if (!ValidationUtils.instance) {
      ValidationUtils.instance = new ValidationUtils();
    }
    return ValidationUtils.instance;
  }

  // Validate request data
  public validateRequest<T>(
    schema: z.ZodSchema<T>,
    data: unknown,
    context: string = 'request'
  ): { success: true; data: T } | { success: false; error: string; details: any } {
    try {
      const result = schema.safeParse(data);
      
      if (result.success) {
        logger.debug('Validation successful', {
          context,
          dataKeys: typeof data === 'object' && data !== null ? Object.keys(data) : [],
        });
        return { success: true, data: result.data };
      } else {
        logger.warn('Validation failed', {
          context,
          errors: result.error.flatten(),
        });
        return {
          success: false,
          error: 'Validation failed',
          details: result.error.flatten(),
        };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown validation error';
      logger.error('Validation error', {
        context,
        error: errorMessage,
      });
      return {
        success: false,
        error: 'Validation error',
        details: { error: errorMessage },
      };
    }
  }

  // Validate URL
  public validateUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  // Validate language code
  public validateLanguageCode(code: string): boolean {
    return /^[a-z]{2}$/.test(code.toLowerCase());
  }

  // Validate email
  public validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Validate UUID
  public validateUUID(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  // Sanitize text input
  public sanitizeText(text: string, maxLength?: number): string {
    let sanitized = text.trim();
    
    if (maxLength && sanitized.length > maxLength) {
      sanitized = sanitized.substring(0, maxLength);
    }
    
    return sanitized;
  }

  // Sanitize URL
  public sanitizeUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      
      // Only allow http and https protocols
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        return null;
      }
      
      return urlObj.toString();
    } catch {
      return null;
    }
  }

  // Validate and sanitize crawler options
  public validateCrawlerOptions(options: any): z.infer<typeof TravelValidationSchemas.crawlerOptions> {
    const result = TravelValidationSchemas.crawlerOptions.safeParse(options);
    
    if (result.success) {
      return result.data;
    } else {
      logger.warn('Invalid crawler options, using defaults', {
        errors: result.error.flatten(),
      });
      return TravelValidationSchemas.crawlerOptions.parse({});
    }
  }

  // Validate and sanitize AI options
  public validateAIOptions(options: any): z.infer<typeof TravelValidationSchemas.aiOptions> {
    const result = TravelValidationSchemas.aiOptions.safeParse(options);
    
    if (result.success) {
      return result.data;
    } else {
      logger.warn('Invalid AI options, using defaults', {
        errors: result.error.flatten(),
      });
      return TravelValidationSchemas.aiOptions.parse({});
    }
  }

  // Validate batch size
  public validateBatchSize(size: number, maxSize: number = 50): number {
    if (size <= 0) return 1;
    if (size > maxSize) return maxSize;
    return size;
  }

  // Validate pagination parameters
  public validatePagination(page: number, limit: number, maxLimit: number = 100): {
    page: number;
    limit: number;
    offset: number;
  } {
    const validPage = Math.max(1, Math.floor(page) || 1);
    const validLimit = Math.max(1, Math.min(Math.floor(limit) || 10, maxLimit));
    const offset = (validPage - 1) * validLimit;

    return {
      page: validPage,
      limit: validLimit,
      offset,
    };
  }

  // Validate date range
  public validateDateRange(startDate: string, endDate: string): {
    start: Date;
    end: Date;
  } | null {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return null;
      }

      if (start > end) {
        return null;
      }

      return { start, end };
    } catch {
      return null;
    }
  }

  // Validate content length
  public validateContentLength(content: string, minLength: number = 10, maxLength?: number): boolean {
    if (content.length < minLength) return false;
    if (maxLength && content.length > maxLength) return false;
    return true;
  }

  // Validate file size
  public validateFileSize(size: number, maxSize: number = 10 * 1024 * 1024): boolean { // 10MB default
    return size > 0 && size <= maxSize;
  }

  // Validate file type
  public validateFileType(filename: string, allowedTypes: string[] = ['txt', 'html', 'md']): boolean {
    const extension = filename.split('.').pop()?.toLowerCase();
    return extension ? allowedTypes.includes(extension) : false;
  }
}

// Export commonly used schemas
export const CommonSchemas = {
  // Request schemas
  crawlRequest: RequestValidationSchemas.crawlRequest,
  chatRequest: RequestValidationSchemas.chatRequest,
  batchCrawlRequest: RequestValidationSchemas.batchCrawlRequest,
  textGenerationRequest: RequestValidationSchemas.textGenerationRequest,

  // Response schemas
  baseResponse: ResponseValidationSchemas.baseResponse,
  successResponse: ResponseValidationSchemas.successResponse,
  errorResponse: ResponseValidationSchemas.errorResponse,
  crawlResponse: ResponseValidationSchemas.crawlResponse,
  summaryResponse: ResponseValidationSchemas.summaryResponse,
  analysisResponse: ResponseValidationSchemas.analysisResponse,

  // Option schemas
  crawlerOptions: TravelValidationSchemas.crawlerOptions,
  aiOptions: TravelValidationSchemas.aiOptions,
  chatOptions: TravelValidationSchemas.chatOptions,
};
