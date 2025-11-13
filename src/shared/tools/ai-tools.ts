import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { GenkitConfigManager } from '../configs/genkit-config';
import Logger from '../utils/logger';

const logger = Logger.getInstance();

// AI Tool Schemas
export const TextGenerationSchema = z.object({
  prompt: z.string().min(1),
  maxTokens: z.number().min(1).max(8192).optional().default(1000),
  temperature: z.number().min(0).max(2).optional().default(0.7),
  model: z.string().optional().default('gemini-2.5-flash'),
});

export const SummarizationSchema = z.object({
  content: z.string().min(10),
  maxLength: z.number().min(50).max(2000).optional().default(500),
  includeKeyPoints: z.boolean().optional().default(true),
  language: z.string().optional().default('English'),
  focus: z.string().optional().default('travel'),
});

export const SentimentAnalysisSchema = z.object({
  content: z.string().min(10),
  context: z.string().optional().default('travel'),
});

export const ContentAnalysisSchema = z.object({
  content: z.string().min(10),
  analysisType: z.enum(['destinations', 'activities', 'tips', 'recommendations', 'all']).default('all'),
  language: z.string().optional().default('English'),
});

export const ChatSchema = z.object({
  message: z.string().min(1),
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
    maxResponseLength: z.number().min(50).max(10000).optional().default(1000),
    temperature: z.number().min(0).max(2).optional().default(0.7),
    includeContext: z.boolean().optional().default(true),
    language: z.string().optional().default('English'),
  }).optional(),
});

// AI Tool Results
export interface TextGenerationResult {
  success: boolean;
  text?: string;
  error?: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  duration: number;
}

export interface SummarizationResult {
  sentiment?: any;
  confidence?: any;
  success: boolean;
  summary?: string;
  keyPoints?: string[];
  error?: string;
  duration?: number;
}

export interface SentimentAnalysisResult {
  success: boolean;
  sentiment?: 'positive' | 'negative' | 'neutral';
  confidence?: number;
  reasoning?: string;
  error?: string;
  duration?: number;
}

export interface ContentAnalysisResult {
  success: boolean;
  destinations?: string[];
  activities?: string[];
  tips?: string[];
  recommendations?: string[];
  error?: string;
  duration: number;
}

export interface ChatResult {
  success: boolean;
  response?: string;
  conversationId?: string;
  error?: string;
  duration: number;
}

// AI Tools Class
export class AITools {
  private static instance: AITools;
  private ai: any;
  private configManager: GenkitConfigManager;

  private constructor() {
    this.configManager = GenkitConfigManager.getInstance();
    this.initializeAI();
  }

  public static getInstance(): AITools {
    if (!AITools.instance) {
      AITools.instance = new AITools();
    }
    return AITools.instance;
  }

  private initializeAI(): void {
    try {
      this.ai = genkit({
        plugins: [
          googleAI({
            apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
          }),
        ],
      });
      logger.info('AI Tools initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize AI Tools', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  // Text Generation Tool
  public async generateText(input: z.infer<typeof TextGenerationSchema>): Promise<TextGenerationResult> {
    const startTime = Date.now();
    const requestId = `text-gen-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    logger.info('Starting text generation', {
      requestId,
      promptLength: input.prompt.length,
      maxTokens: input.maxTokens,
      temperature: input.temperature,
    });

    try {
      const result = await this.ai.generate({
        model: googleAI.model(input.model, {
          temperature: input.temperature,
          maxOutputTokens: input.maxTokens,
        }),
        prompt: input.prompt,
      });

      logger.info('Text generation completed', {
        requestId,
        success: true,
        duration: Date.now() - startTime,
      });

      return {
        success: true,
        text: result.message?.content?.[0]?.text || '',
        usage: {
          promptTokens: result.usage?.inputTokens || 0,
          completionTokens: result.usage?.outputTokens || 0,
          totalTokens: result.usage?.totalTokens || 0,
        },
        duration: Date.now() - startTime,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Text generation failed', {
        requestId,
        error: errorMessage,
        duration: Date.now() - startTime,
      });

      return {
        success: false,
        error: errorMessage,
        duration: Date.now() - startTime,
      };
    }
  }
  // Chat Tool
  public async chatWithAI(input: z.infer<typeof ChatSchema>): Promise<ChatResult> {
    const startTime = Date.now();
    const requestId = `chat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    logger.info('Starting chat with AI', {
      requestId,
      messageLength: input.message.length,
      conversationId: input.conversationId,
      userId: input.context?.userId,
      temperature: input.options?.temperature,
    });

    try {
      const prompt = this.buildChatPrompt(input);
      
      const result = await this.ai.generate({
        model: googleAI.model('gemini-2.5-flash', {
          temperature: input.options?.temperature || 0.7,
          maxOutputTokens: input.options?.maxResponseLength || 1000,
        }),
        prompt,
      });

      const response = (result.message?.content?.[0]?.text || '').trim();
      const conversationId = input.conversationId || `conv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      logger.info('Chat with AI completed', {
        requestId,
        success: true,
        responseLength: response.length,
        conversationId,
        duration: Date.now() - startTime,
      });

      return {
        success: true,
        response,
        conversationId,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Chat with AI failed', {
        requestId,
        error: errorMessage,
        duration: Date.now() - startTime,
      });

      return {
        success: false,
        error: errorMessage,
        duration: Date.now() - startTime,
      };
    }
  }

  // Helper methods
  private buildSummarizationPrompt(input: z.infer<typeof SummarizationSchema>): string {
    let prompt = `You are an expert ${input.focus} content analyst. Please analyze and summarize the following content in ${input.language}.\n\n`;
    prompt += `Content:\n${input.content}\n\n`;
    prompt += `Please provide:\n`;
    prompt += `1. A concise summary (maximum ${input.maxLength} characters)\n`;
    
    if (input.includeKeyPoints) {
      prompt += `2. 3-5 key points about this ${input.focus} content\n`;
    }
    
    prompt += `\nFormat your response as JSON:\n`;
    prompt += `{\n`;
    prompt += `  "summary": "your summary here"`;
    
    if (input.includeKeyPoints) {
      prompt += `,\n  "keyPoints": ["point1", "point2", "point3"]`;
    }
    
    prompt += `\n}\n\n`;
    prompt += `Focus on ${input.focus}-related information that would be useful for users.`;

    return prompt;
  }

  private buildContentAnalysisPrompt(input: z.infer<typeof ContentAnalysisSchema>): string {
    let prompt = `Extract ${input.analysisType} insights from this ${input.language} travel content.\n\n`;
    prompt += `Content: ${input.content}\n\n`;
    
    if (input.analysisType === 'all') {
      prompt += `Respond in JSON format:\n`;
      prompt += `{\n`;
      prompt += `  "destinations": ["destination1", "destination2"],\n`;
      prompt += `  "activities": ["activity1", "activity2"],\n`;
      prompt += `  "tips": ["tip1", "tip2"],\n`;
      prompt += `  "recommendations": ["recommendation1", "recommendation2"]\n`;
      prompt += `}`;
    } else {
      prompt += `Extract only ${input.analysisType} and respond in JSON format:\n`;
      prompt += `{\n`;
      prompt += `  "${input.analysisType}": ["item1", "item2", "item3"]\n`;
      prompt += `}`;
    }

    return prompt;
  }

  private buildChatPrompt(input: z.infer<typeof ChatSchema>): string {
    let prompt = `You are a helpful AI assistant specialized in travel and general conversation. `;
    
    if (input.options?.language && input.options.language !== 'English') {
      prompt += `Please respond in ${input.options.language}. `;
    }
    
    prompt += `\n\n`;
    
    // Include conversation context if available
    if (input.context?.previousMessages && input.context.previousMessages.length > 0 && input.options?.includeContext) {
      prompt += `Previous conversation context:\n`;
      input.context.previousMessages.slice(-5).forEach(msg => {
        prompt += `${msg.role}: ${msg.content}\n`;
      });
      prompt += `\n`;
    }
    
    prompt += `User message: ${input.message}\n\n`;
    prompt += `Please provide a helpful, accurate, and engaging response. `;
    
    if (input.options?.maxResponseLength) {
      prompt += `Keep your response concise and under ${input.options.maxResponseLength} characters. `;
    }
    
    prompt += `If the user asks about travel, provide practical and useful information.`;

    return prompt;
  }
}
