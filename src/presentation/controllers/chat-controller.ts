import { Response, NextFunction } from 'express';
import { 
  chatBoxFlow,
} from '../../application/workflows/genkit-workflows';

import { RequestWithId } from '../middleware/middleware';

import { 
  ValidationUtils, 
  ErrorHandler, 
  ErrorResponseFormatter,
  CommonSchemas
} from '../../shared/tools';

import Logger from '../../shared/utils/logger';

const logger = Logger.getInstance();
const validationUtils = ValidationUtils.getInstance();
const errorHandler = ErrorHandler.getInstance();
const errorFormatter = ErrorResponseFormatter.getInstance();

export class ChatController {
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
}