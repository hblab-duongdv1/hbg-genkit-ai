import { MongoClient, Db, ClientSession, ObjectId as MongoObjectId } from 'mongodb';
import mongoose from 'mongoose';
import Logger from '../../shared/utils/logger';
import ConfigManager from '../../shared/configs/app-config';

export interface ConnectionInfo {
  database: string;
  connectionStatus: string;
}

interface ConnectionOptions {
  connectionStringSource: 'DIRECT_URI' | 'AWS_SECRET_MANAGER';
  mongoUri?: string;
  database: string;
  clusterId?: string;
  secretsManagerArn?: string;
  secretsManagerKey?: string;
}

class DatabaseService {
  private static instance: DatabaseService;
  private mongoClient: MongoClient | null = null;
  private mongooseConnection: typeof mongoose | null = null;
  private connections: Map<string, { database: Db; connectionStatus: string }> = new Map();
  private logger = Logger.getInstance();
  private config = ConfigManager.getInstance().getConfig();

  private constructor() {}

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public async connect(options: ConnectionOptions): Promise<void> {
    try {
      if (options.connectionStringSource === 'DIRECT_URI') {
        await this.connectWithDirectUri(options);
      } else if (options.connectionStringSource === 'AWS_SECRET_MANAGER') {
        await this.connectWithAWSSecretManager(options);
      }
    } catch (error) {
      this.logger.error('Failed to connect to database', {
        error: error instanceof Error ? error.message : 'Unknown error',
        connectionSource: options.connectionStringSource,
      });
      throw error;
    }
  }

  private async connectWithDirectUri(options: ConnectionOptions): Promise<void> {
    const mongoUri = options.mongoUri || this.config.mongodb.url;
    const database = options.database || this.config.mongodb.database;

    this.logger.info(`Connecting to MongoDB with direct URI: ${mongoUri}, database: ${database}`);

    // Connect with native MongoDB driver
    this.mongoClient = new MongoClient(mongoUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    await this.mongoClient.connect();
    const db = this.mongoClient.db(database);
    
    this.connections.set(database, {
      database: db,
      connectionStatus: 'connected',
    });

    // Connect with Mongoose
    await mongoose.connect(mongoUri, {
      dbName: database,
    });

    this.mongooseConnection = mongoose;
    this.logger.info(`Successfully connected to MongoDB database: ${database}`);
  }

  private async connectWithAWSSecretManager(options: ConnectionOptions): Promise<void> {
    // This would be implemented when AWS integration is needed
    // For now, we'll throw an error indicating it's not implemented
    throw new Error('AWS Secret Manager connection not implemented yet');
  }

  public getConnections(): Record<string, ConnectionInfo> {
    const result: Record<string, ConnectionInfo> = {};
    this.connections.forEach((conn, key) => {
      result[key] = {
        database: conn.database.databaseName,
        connectionStatus: conn.connectionStatus,
      };
    });
    return result;
  }

  public getConnection(databaseName?: string): Db | null {
    const dbName = databaseName || this.config.mongodb.database;
    const connection = this.connections.get(dbName);
    return connection ? connection.database : null;
  }

  public getMongooseConnection(): typeof mongoose | null {
    return this.mongooseConnection;
  }

  public enableDebugMode(): void {
    if (this.mongooseConnection) {
      this.mongooseConnection.set('debug', true);
      this.logger.info('MongoDB debug mode enabled');
    }
  }

  public ObjectId(str?: string): MongoObjectId {
    return new MongoObjectId(str);
  }

  public async startSession(databaseName?: string): Promise<ClientSession> {
    const dbName = databaseName || this.config.mongodb.database;
    const connection = this.connections.get(dbName);
    
    if (!connection) {
      throw new Error(`No connection found for database: ${dbName}`);
    }

    return this.mongoClient!.startSession();
  }

  public async disconnect(): Promise<void> {
    try {
      if (this.mongoClient) {
        await this.mongoClient.close();
        this.logger.info('MongoDB client disconnected');
      }

      if (this.mongooseConnection) {
        await this.mongooseConnection.disconnect();
        this.logger.info('Mongoose disconnected');
      }

      this.connections.clear();
    } catch (error) {
      this.logger.error('Error disconnecting from database', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  public async healthCheck(): Promise<boolean> {
    try {
      const db = this.getConnection();
      if (!db) {
        return false;
      }

      await db.admin().ping();
      return true;
    } catch (error) {
      this.logger.error('Database health check failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }
}

export default DatabaseService;
