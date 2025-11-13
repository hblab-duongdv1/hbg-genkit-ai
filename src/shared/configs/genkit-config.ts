import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import ConfigManager from './app-config';
import Logger from '../utils/logger';
import { ErrorHandler, RetryUtils, AppError, ErrorType } from '../tools/error-handling-tools';

export interface GenkitConfig {
  apiKey: string;
  projectId?: string;
  location?: string;
  defaultModel: string;
  temperature: number;
  maxTokens: number;
  timeout: number;
  retryConfig: {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
  };
}

export class GenkitConfigManager {
  private static instance: GenkitConfigManager;
  private logger = Logger.getInstance();
  private errorHandler = ErrorHandler.getInstance();
  private retryUtils = RetryUtils.getInstance();
  private ai: any;
  private config: GenkitConfig;
  private isInitialized: boolean = false;

  private constructor() {
    this.config = this.loadConfig();
    // Initialize Genkit synchronously - the actual async initialization happens in getAI()
    this.createGenkitInstance();
    this.isInitialized = true;
  }

  public static getInstance(): GenkitConfigManager {
    if (!GenkitConfigManager.instance) {
      GenkitConfigManager.instance = new GenkitConfigManager();
    }
    return GenkitConfigManager.instance;
  }

  private loadConfig(): GenkitConfig {
    const appConfig = ConfigManager.getInstance().getConfig();
    
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw this.errorHandler.createInternalError(
        'Gemini API key is required. Please set GEMINI_API_KEY or GOOGLE_API_KEY environment variable.',
        { environmentVariables: Object.keys(process.env).filter(key => key.includes('API')) }
      );
    }

    return {
      apiKey,
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID || appConfig.googleCloud?.projectId,
      location: process.env.VERTEX_AI_LOCATION || appConfig.vertexAI?.location || 'asia-southeast1',
      defaultModel: process.env.VERTEX_AI_MODEL || appConfig.vertexAI?.model || 'gemini-2.5-flash',
      temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
      maxTokens: parseInt(process.env.AI_MAX_TOKENS || '1000'),
      timeout: parseInt(process.env.AI_TIMEOUT || '30000'),
      retryConfig: {
        maxRetries: parseInt(process.env.AI_MAX_RETRIES || '3'),
        baseDelay: parseInt(process.env.AI_BASE_DELAY || '2000'),
        maxDelay: parseInt(process.env.AI_MAX_DELAY || '15000'),
        backoffMultiplier: parseFloat(process.env.AI_BACKOFF_MULTIPLIER || '2'),
      },
    };
  }

  private async initializeGenkit(): Promise<void> {
    try {
      this.logger.info('Initializing Genkit AI', {
        projectId: this.config.projectId,
        location: this.config.location,
        defaultModel: this.config.defaultModel,
        temperature: this.config.temperature,
        maxTokens: this.config.maxTokens,
      });

      // Initialize with retry logic
      await this.retryUtils.executeWithRetry(
        async () => {
          this.createGenkitInstance();
          return Promise.resolve();
        },
        {
          maxRetries: this.config.retryConfig.maxRetries,
          baseDelay: this.config.retryConfig.baseDelay,
          maxDelay: this.config.retryConfig.maxDelay,
          backoffMultiplier: this.config.retryConfig.backoffMultiplier,
          retryableErrors: [ErrorType.NETWORK_ERROR, ErrorType.TIMEOUT_ERROR],
        },
        'genkit-initialization'
      );

      this.isInitialized = true;
      this.logger.info('Genkit AI initialized successfully');
    } catch (error) {
      const appError = this.errorHandler.handleError(error as Error, {
        config: {
          projectId: this.config.projectId,
          location: this.config.location,
          defaultModel: this.config.defaultModel,
        },
      });
      
      this.logger.error('Failed to initialize Genkit AI', {
        error: appError.toJSON(),
      });
      
      throw appError;
    }
  }

  private createGenkitInstance(): void {
    try {
      this.ai = genkit({
        plugins: [
          googleAI({
            apiKey: this.config.apiKey,
          }),
        ],
      });

      // Skip connection test for now to avoid blocking startup
      // this.testConnection();
    } catch (error) {
      throw this.errorHandler.createAIError(
        'Failed to create Genkit instance',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }

  private async testConnection(): Promise<void> {
    try {
      // Simple test to verify the connection
      const testPrompt = 'Hello, this is a connection test.';
      const result = await this.ai.generate({
        model: googleAI.model(this.config.defaultModel, {
          temperature: 0.1,
          maxOutputTokens: 10,
        }),
        prompt: testPrompt,
      });

      console.log('result', result.message.content);

      if (!result || !result.message || !result.message.content) {
        throw new Error('Invalid response from AI service');
      }

      this.logger.debug('Genkit connection test successful', {
        responseLength: result.message.content.length,
      });
    } catch (error) {
      console.log('error', error);
      throw this.errorHandler.createAIError(
        'Genkit connection test failed',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }

  public getAI(): any {
    if (!this.isInitialized || !this.ai) {
      throw this.errorHandler.createInternalError(
        'Genkit AI is not initialized. Please check your configuration.',
        { isInitialized: this.isInitialized, hasAI: !!this.ai }
      );
    }
    return this.ai;
  }

  public getConfig(): GenkitConfig {
    return { ...this.config };
  }

  public getAppConfig() {
    return ConfigManager.getInstance().getConfig();
  }

  public async regenerateAI(): Promise<void> {
    this.logger.info('Regenerating Genkit AI instance');
    this.isInitialized = false;
    this.ai = null;
    await this.initializeGenkit();
  }

  public isReady(): boolean {
    return this.isInitialized && !!this.ai;
  }

  public getHealthStatus(): {
    status: 'healthy' | 'unhealthy' | 'initializing';
    isInitialized: boolean;
    hasAI: boolean;
    config: Partial<GenkitConfig>;
  } {
    return {
      status: this.isReady() ? 'healthy' : (this.isInitialized ? 'unhealthy' : 'initializing'),
      isInitialized: this.isInitialized,
      hasAI: !!this.ai,
      config: {
        projectId: this.config.projectId,
        location: this.config.location,
        defaultModel: this.config.defaultModel,
        temperature: this.config.temperature,
        maxTokens: this.config.maxTokens,
      },
    };
  }

  public async validateConfiguration(): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate API key
    if (!this.config.apiKey) {
      errors.push('API key is missing');
    } else if (this.config.apiKey.length < 20) {
      warnings.push('API key seems too short');
    }

    // Validate model
    const validModels = ['gemini-2.5-flash', 'gemini-1.5-pro', 'gemini-1.5-flash'];
    if (!validModels.includes(this.config.defaultModel)) {
      warnings.push(`Model ${this.config.defaultModel} may not be supported`);
    }

    // Validate temperature
    if (this.config.temperature < 0 || this.config.temperature > 2) {
      errors.push('Temperature must be between 0 and 2');
    }

    // Validate max tokens
    if (this.config.maxTokens < 1 || this.config.maxTokens > 8192) {
      errors.push('Max tokens must be between 1 and 8192');
    }

    // Validate timeout
    if (this.config.timeout < 1000 || this.config.timeout > 300000) {
      warnings.push('Timeout should be between 1 and 300 seconds');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
