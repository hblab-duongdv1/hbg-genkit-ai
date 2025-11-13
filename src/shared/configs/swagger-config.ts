import swaggerJsdoc from 'swagger-jsdoc';
import { SwaggerDefinition } from 'swagger-jsdoc';

const swaggerDefinition: SwaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'HBG Genkit AI API',
    version: '2.0.0',
    description: 'Enhanced Firebase Genkit AI project with advanced tools, caching, and comprehensive error handling for travel data crawling and analysis',
    contact: {
      name: 'HBG Team',
      email: 'support@hbg-team.com',
    },
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT',
    },
  },
  servers: [
    {
      url: 'http://localhost:8080',
      description: 'Development server',
    },
    {
      url: 'https://api.hbg-genkit-ai.com',
      description: 'Production server',
    },
  ],
  components: {
    securitySchemes: {
      FirebaseAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Firebase Authentication Token',
      },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false,
          },
          message: {
            type: 'string',
            example: 'Error message',
          },
          error: {
            type: 'object',
            properties: {
              code: {
                type: 'string',
                example: 'VALIDATION_ERROR',
              },
              details: {
                type: 'string',
                example: 'Detailed error information',
              },
            },
          },
          requestId: {
            type: 'string',
            example: 'req_123456789',
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2024-01-01T00:00:00.000Z',
          },
        },
      },
      SuccessResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: true,
          },
          message: {
            type: 'string',
            example: 'Operation completed successfully',
          },
          data: {
            type: 'object',
          },
          requestId: {
            type: 'string',
            example: 'req_123456789',
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2024-01-01T00:00:00.000Z',
          },
        },
      },
      CrawlRequest: {
        type: 'object',
        required: ['url'],
        properties: {
          url: {
            type: 'string',
            format: 'uri',
            example: 'https://example-travel-site.com',
            description: 'URL to crawl',
          },
          options: {
            type: 'object',
            properties: {
              includeImages: {
                type: 'boolean',
                default: true,
                description: 'Include images in the crawl result',
              },
              includeLinks: {
                type: 'boolean',
                default: true,
                description: 'Include links in the crawl result',
              },
              maxRetries: {
                type: 'integer',
                minimum: 1,
                maximum: 5,
                default: 3,
                description: 'Maximum number of retry attempts',
              },
              timeout: {
                type: 'integer',
                minimum: 5000,
                maximum: 60000,
                default: 30000,
                description: 'Request timeout in milliseconds',
              },
            },
          },
        },
      },
      BatchCrawlRequest: {
        type: 'object',
        required: ['urls'],
        properties: {
          urls: {
            type: 'array',
            items: {
              type: 'string',
              format: 'uri',
            },
            example: ['https://example1.com', 'https://example2.com'],
            description: 'Array of URLs to crawl',
          },
          options: {
            type: 'object',
            properties: {
              includeImages: {
                type: 'boolean',
                default: true,
                description: 'Include images in the crawl result',
              },
              includeLinks: {
                type: 'boolean',
                default: true,
                description: 'Include links in the crawl result',
              },
              maxRetries: {
                type: 'integer',
                minimum: 1,
                maximum: 5,
                default: 3,
                description: 'Maximum number of retry attempts',
              },
              timeout: {
                type: 'integer',
                minimum: 5000,
                maximum: 60000,
                default: 30000,
                description: 'Request timeout in milliseconds',
              },
              concurrency: {
                type: 'integer',
                minimum: 1,
                maximum: 10,
                default: 3,
                description: 'Number of concurrent requests',
              },
            },
          },
        },
      },
      ChatRequest: {
        type: 'object',
        required: ['message'],
        properties: {
          message: {
            type: 'string',
            example: 'Tell me about travel destinations in Japan',
            description: 'User message to send to AI',
          },
          context: {
            type: 'object',
            description: 'Additional context for the AI conversation',
          },
          options: {
            type: 'object',
            properties: {
              temperature: {
                type: 'number',
                minimum: 0,
                maximum: 2,
                default: 0.7,
                description: 'AI response creativity level',
              },
              maxTokens: {
                type: 'integer',
                minimum: 100,
                maximum: 4000,
                default: 1000,
                description: 'Maximum tokens in AI response',
              },
            },
          },
        },
      },
      UserProfile: {
        type: 'object',
        properties: {
          uid: {
            type: 'string',
            example: 'user123',
            description: 'Firebase user ID',
          },
          email: {
            type: 'string',
            format: 'email',
            example: 'user@example.com',
            description: 'User email address',
          },
          emailVerified: {
            type: 'boolean',
            example: true,
            description: 'Email verification status',
          },
          name: {
            type: 'string',
            example: 'John Doe',
            description: 'User display name',
          },
          picture: {
            type: 'string',
            format: 'uri',
            example: 'https://example.com/avatar.jpg',
            description: 'User profile picture URL',
          },
          customClaims: {
            type: 'object',
            description: 'Custom user claims',
          },
        },
      },
    },
  },
  security: [
    {
      FirebaseAuth: [],
    },
  ],
};

const options = {
  definition: swaggerDefinition,
  apis: [
    './src/presentation/controllers/*.ts',
    './src/presentation/routes/*.ts',
    './src/index.ts',
  ],
};

export const swaggerSpec = swaggerJsdoc(options);
export default swaggerSpec;
