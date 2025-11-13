import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export interface AppConfig {
  nodeEnv: string;
  port: number;
  firebase?: FirebaseConfig;
  googleCloud?: GoogleCloudConfig;
  vertexAI: VertexAIConfig;
  logging: LoggingConfig;
  crawler: CrawlerConfig;
  api: ApiConfig;
  mongodb: MongoDBConfig;
}

export interface FirebaseConfig {
  projectId: string;
  privateKey: string;
  clientEmail: string;
}

export interface GoogleCloudConfig {
  projectId: string;
  credentialsPath: string;
}

export interface VertexAIConfig {
  location: string;
  model: string;
}

export interface LoggingConfig {
  level: string;
  filePath: string;
}

export interface CrawlerConfig {
  userAgent: string;
  timeout: number;
  maxRetries: number;
}

export interface ApiConfig {
  rateLimit: number;
  timeout: number;
}

export interface MongoDBConfig {
  url: string;
  database: string;
  local: boolean;
  secretManagerMongo?: string;
  secretManagerMongoKey?: string;
  secretManagerMongoDatabase?: string;
}

class ConfigManager {
  private static instance: ConfigManager;
  private config: AppConfig;

  private constructor() {
    this.config = this.loadConfig();
  }

  public static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  private loadConfig(): AppConfig {
    const config: AppConfig = {
      nodeEnv: process.env.NODE_ENV || 'development',
      port: parseInt(process.env.PORT || '3000', 10),
      vertexAI: {
        location: process.env.VERTEX_AI_LOCATION || 'asia-southeast1',
        model: process.env.VERTEX_AI_MODEL || 'gemini-2.5-flash',
      },
      logging: {
        level: process.env.LOG_LEVEL || 'info',
        filePath: process.env.LOG_FILE_PATH || './logs/app.log',
      },
      crawler: {
        userAgent: process.env.CRAWLER_USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        timeout: parseInt(process.env.CRAWLER_TIMEOUT || '30000', 10),
        maxRetries: parseInt(process.env.CRAWLER_MAX_RETRIES || '3', 10),
      },
      api: {
        rateLimit: parseInt(process.env.API_RATE_LIMIT || '100', 10),
        timeout: parseInt(process.env.API_TIMEOUT || '30000', 10),
      },
      mongodb: {
        url: process.env.MONGO_URL || 'mongodb://localhost:27017/takibo-dev',
        database: process.env.MONGO_DATABASE || 'takibo-dev',
        local: process.env.LOCAL === 'true',
        secretManagerMongo: process.env.SECRET_MANAGER_MONGO,
        secretManagerMongoKey: process.env.SECRET_MANAGER_MONGO_KEY,
        secretManagerMongoDatabase: process.env.SECRET_MANAGER_MONGO_DATABASE,
      }
    };

    // Load Firebase configuration if available
    if (process.env.FIREBASE_PROJECT_ID) {
      config.firebase = {
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n') || '',
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
      };
    }

    // Load Google Cloud configuration if available
    if (process.env.GOOGLE_CLOUD_PROJECT_ID) {
      config.googleCloud = {
        projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
        credentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
      };
    }

    return config;
  }

  public getConfig(): AppConfig {
    return this.config;
  }
}

export default ConfigManager;
