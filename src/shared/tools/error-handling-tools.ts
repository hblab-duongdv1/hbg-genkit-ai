import Logger from '../utils/logger';

const logger = Logger.getInstance();

// Error types
export enum ErrorType {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  AI_ERROR = 'AI_ERROR',
  CRAWLER_ERROR = 'CRAWLER_ERROR',
  CACHE_ERROR = 'CACHE_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

// Error severity levels
export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

// Custom error class
export class AppError extends Error {
  public readonly type: ErrorType;
  public readonly severity: ErrorSeverity;
  public readonly code: string;
  public readonly context?: any;
  public readonly retryable: boolean;
  public readonly timestamp: Date;
  public readonly requestId?: string;

  constructor(
    message: string,
    type: ErrorType = ErrorType.UNKNOWN_ERROR,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    code: string = 'UNKNOWN',
    context?: any,
    retryable: boolean = false,
    requestId?: string
  ) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.severity = severity;
    this.code = code;
    this.context = context;
    this.retryable = retryable;
    this.timestamp = new Date();
    this.requestId = requestId;

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }

  public toJSON(): any {
    return {
      name: this.name,
      message: this.message,
      type: this.type,
      severity: this.severity,
      code: this.code,
      context: this.context,
      retryable: this.retryable,
      timestamp: this.timestamp.toISOString(),
      requestId: this.requestId,
      stack: this.stack,
    };
  }
}

// Retry configuration
export interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryableErrors: ErrorType[];
}

// Default retry configurations
export const DefaultRetryConfigs: Record<string, RetryConfig> = {
  network: {
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffMultiplier: 2,
    retryableErrors: [
      ErrorType.NETWORK_ERROR,
      ErrorType.TIMEOUT_ERROR,
      ErrorType.RATE_LIMIT_ERROR,
    ],
  },
  ai: {
    maxRetries: 2,
    baseDelay: 2000,
    maxDelay: 15000,
    backoffMultiplier: 2,
    retryableErrors: [
      ErrorType.AI_ERROR,
      ErrorType.RATE_LIMIT_ERROR,
      ErrorType.TIMEOUT_ERROR,
    ],
  },
  crawler: {
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffMultiplier: 2,
    retryableErrors: [
      ErrorType.CRAWLER_ERROR,
      ErrorType.NETWORK_ERROR,
      ErrorType.TIMEOUT_ERROR,
      ErrorType.RATE_LIMIT_ERROR,
    ],
  },
};

// Error Handler Class
export class ErrorHandler {
  private static instance: ErrorHandler;

  private constructor() {}

  public static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  // Handle and log error
  public handleError(error: Error, context?: any, requestId?: string): AppError {
    let appError: AppError;

    if (error instanceof AppError) {
      appError = error;
    } else {
      appError = this.convertToAppError(error, context, requestId);
    }

    // Log error based on severity
    this.logError(appError);

    return appError;
  }

  // Convert generic error to AppError
  private convertToAppError(error: Error, context?: any, requestId?: string): AppError {
    const errorType = this.determineErrorType(error);
    const severity = this.determineErrorSeverity(errorType);
    const code = this.generateErrorCode(errorType);
    const retryable = this.isRetryableError(errorType);

    return new AppError(
      error.message,
      errorType,
      severity,
      code,
      context,
      retryable,
      requestId
    );
  }

  // Determine error type from error
  private determineErrorType(error: Error): ErrorType {
    const message = error.message.toLowerCase();
    const name = error.name.toLowerCase();

    if (name.includes('validation') || message.includes('validation')) {
      return ErrorType.VALIDATION_ERROR;
    }

    if (name.includes('network') || message.includes('network') || message.includes('econnreset') || message.includes('enotfound')) {
      return ErrorType.NETWORK_ERROR;
    }

    if (name.includes('timeout') || message.includes('timeout')) {
      return ErrorType.TIMEOUT_ERROR;
    }

    if (message.includes('rate limit') || message.includes('too many requests')) {
      return ErrorType.RATE_LIMIT_ERROR;
    }

    if (message.includes('unauthorized') || message.includes('401')) {
      return ErrorType.AUTHENTICATION_ERROR;
    }

    if (message.includes('forbidden') || message.includes('403')) {
      return ErrorType.AUTHORIZATION_ERROR;
    }

    if (message.includes('not found') || message.includes('404')) {
      return ErrorType.NOT_FOUND_ERROR;
    }

    if (message.includes('ai') || message.includes('genkit') || message.includes('gemini')) {
      return ErrorType.AI_ERROR;
    }

    if (message.includes('crawler') || message.includes('cheerio') || message.includes('axios')) {
      return ErrorType.CRAWLER_ERROR;
    }

    return ErrorType.INTERNAL_ERROR;
  }

  // Determine error severity
  private determineErrorSeverity(errorType: ErrorType): ErrorSeverity {
    switch (errorType) {
      case ErrorType.CONFIGURATION_ERROR:
      case ErrorType.AUTHENTICATION_ERROR:
      case ErrorType.AUTHORIZATION_ERROR:
        return ErrorSeverity.CRITICAL;
      
      case ErrorType.AI_ERROR:
      case ErrorType.EXTERNAL_SERVICE_ERROR:
      case ErrorType.INTERNAL_ERROR:
        return ErrorSeverity.HIGH;
      
      case ErrorType.NETWORK_ERROR:
      case ErrorType.CRAWLER_ERROR:
      case ErrorType.TIMEOUT_ERROR:
        return ErrorSeverity.MEDIUM;
      
      case ErrorType.VALIDATION_ERROR:
      case ErrorType.NOT_FOUND_ERROR:
      case ErrorType.RATE_LIMIT_ERROR:
        return ErrorSeverity.LOW;
      
      default:
        return ErrorSeverity.MEDIUM;
    }
  }

  // Generate error code
  private generateErrorCode(errorType: ErrorType): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 4);
    return `${errorType}_${timestamp}_${random}`.toUpperCase();
  }

  // Check if error is retryable
  private isRetryableError(errorType: ErrorType): boolean {
    return [
      ErrorType.NETWORK_ERROR,
      ErrorType.TIMEOUT_ERROR,
      ErrorType.RATE_LIMIT_ERROR,
      ErrorType.AI_ERROR,
      ErrorType.CRAWLER_ERROR,
    ].includes(errorType);
  }

  // Log error based on severity
  private logError(error: AppError): void {
    const logData = {
      error: error.toJSON(),
      context: error.context,
      requestId: error.requestId,
    };

    switch (error.severity) {
      case ErrorSeverity.CRITICAL:
        logger.error('Critical error occurred', logData);
        break;
      
      case ErrorSeverity.HIGH:
        logger.error('High severity error occurred', logData);
        break;
      
      case ErrorSeverity.MEDIUM:
        logger.warn('Medium severity error occurred', logData);
        break;
      
      case ErrorSeverity.LOW:
        logger.info('Low severity error occurred', logData);
        break;
    }
  }

  // Create specific error types
  public createValidationError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.VALIDATION_ERROR,
      ErrorSeverity.LOW,
      'VALIDATION_ERROR',
      context,
      false,
      requestId
    );
  }

  public createNetworkError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.NETWORK_ERROR,
      ErrorSeverity.MEDIUM,
      'NETWORK_ERROR',
      context,
      true,
      requestId
    );
  }

  public createAIError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.AI_ERROR,
      ErrorSeverity.HIGH,
      'AI_ERROR',
      context,
      true,
      requestId
    );
  }

  public createCrawlerError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.CRAWLER_ERROR,
      ErrorSeverity.MEDIUM,
      'CRAWLER_ERROR',
      context,
      true,
      requestId
    );
  }

  public createTimeoutError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.TIMEOUT_ERROR,
      ErrorSeverity.MEDIUM,
      'TIMEOUT_ERROR',
      context,
      true,
      requestId
    );
  }

  public createRateLimitError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.RATE_LIMIT_ERROR,
      ErrorSeverity.LOW,
      'RATE_LIMIT_ERROR',
      context,
      true,
      requestId
    );
  }

  public createNotFoundError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.NOT_FOUND_ERROR,
      ErrorSeverity.LOW,
      'NOT_FOUND_ERROR',
      context,
      false,
      requestId
    );
  }

  public createInternalError(message: string, context?: any, requestId?: string): AppError {
    return new AppError(
      message,
      ErrorType.INTERNAL_ERROR,
      ErrorSeverity.HIGH,
      'INTERNAL_ERROR',
      context,
      false,
      requestId
    );
  }
}

// Retry utility class
export class RetryUtils {
  private static instance: RetryUtils;

  private constructor() {}

  public static getInstance(): RetryUtils {
    if (!RetryUtils.instance) {
      RetryUtils.instance = new RetryUtils();
    }
    return RetryUtils.instance;
  }

  // Execute function with retry logic
  public async executeWithRetry<T>(
    fn: () => Promise<T>,
    config: RetryConfig = DefaultRetryConfigs.network,
    context?: string
  ): Promise<T> {
    let lastError: Error | undefined;
    const startTime = Date.now();

    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
      try {
        logger.debug('Executing function with retry', {
          context,
          attempt,
          maxRetries: config.maxRetries,
        });

        const result = await fn();
        
        if (attempt > 1) {
          logger.info('Function succeeded after retry', {
            context,
            attempt,
            totalDuration: Date.now() - startTime,
          });
        }

        return result;
      } catch (error) {
        lastError = error as Error;
        
        logger.warn('Function execution failed', {
          context,
          attempt,
          maxRetries: config.maxRetries,
          error: error instanceof Error ? error.message : 'Unknown error',
        });

        // Check if error is retryable
        if (error instanceof AppError && !config.retryableErrors.includes(error.type)) {
          throw error;
        }

        // Don't retry on last attempt
        if (attempt === config.maxRetries) {
          break;
        }

        // Calculate delay with exponential backoff
        const delay = this.calculateDelay(attempt, config);
        
        logger.debug('Waiting before retry', {
          context,
          attempt,
          delay,
        });

        await this.sleep(delay);
      }
    }

    logger.error('Function failed after all retries', {
      context,
      totalAttempts: config.maxRetries,
      totalDuration: Date.now() - startTime,
      lastError: lastError ? lastError.message : 'Unknown error',
    });

    throw lastError;
  }

  // Calculate delay with exponential backoff and jitter
  private calculateDelay(attempt: number, config: RetryConfig): number {
    const exponentialDelay = config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1);
    const jitter = Math.random() * 1000; // Add up to 1 second of jitter
    return Math.min(exponentialDelay + jitter, config.maxDelay);
  }

  // Sleep utility
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Execute with specific retry config
  public async executeWithNetworkRetry<T>(
    fn: () => Promise<T>,
    context?: string
  ): Promise<T> {
    return this.executeWithRetry(fn, DefaultRetryConfigs.network, context);
  }

  public async executeWithAIRetry<T>(
    fn: () => Promise<T>,
    context?: string
  ): Promise<T> {
    return this.executeWithRetry(fn, DefaultRetryConfigs.ai, context);
  }

  public async executeWithCrawlerRetry<T>(
    fn: () => Promise<T>,
    context?: string
  ): Promise<T> {
    return this.executeWithRetry(fn, DefaultRetryConfigs.crawler, context);
  }
}

// Error response formatter
export class ErrorResponseFormatter {
  private static instance: ErrorResponseFormatter;

  private constructor() {}

  public static getInstance(): ErrorResponseFormatter {
    if (!ErrorResponseFormatter.instance) {
      ErrorResponseFormatter.instance = new ErrorResponseFormatter();
    }
    return ErrorResponseFormatter.instance;
  }

  // Format error for API response
  public formatErrorResponse(error: AppError, includeStack: boolean = false): any {
    const response: any = {
      success: false,
      error: error.message,
      type: error.type,
      code: error.code,
      timestamp: error.timestamp.toISOString(),
    };

    if (error.requestId) {
      response.requestId = error.requestId;
    }

    if (includeStack && process.env.NODE_ENV === 'development') {
      response.stack = error.stack;
    }

    // Don't include sensitive context in production
    if (process.env.NODE_ENV === 'development' && error.context) {
      response.context = error.context;
    }

    return response;
  }

  // Format validation error response
  public formatValidationErrorResponse(errors: any, requestId?: string): any {
    return {
      success: false,
      error: 'Validation failed',
      type: ErrorType.VALIDATION_ERROR,
      code: 'VALIDATION_ERROR',
      details: errors,
      timestamp: new Date().toISOString(),
      requestId,
    };
  }

  // Format generic error response
  public formatGenericErrorResponse(message: string, requestId?: string): any {
    return {
      success: false,
      error: message,
      type: ErrorType.INTERNAL_ERROR,
      code: 'INTERNAL_ERROR',
      timestamp: new Date().toISOString(),
      requestId,
    };
  }
}
