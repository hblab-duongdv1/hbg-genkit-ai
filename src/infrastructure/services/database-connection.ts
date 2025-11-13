import DatabaseService from '../services/database';
import Logger from '../../shared/utils/logger';
import ConfigManager from '../../shared/configs/app-config';

const logger = Logger.getInstance();
const database = DatabaseService.getInstance();
const config = ConfigManager.getInstance().getConfig();

const LOCAL = config.mongodb.local ? 'true' : 'false';
const MONGO_URL = config.mongodb.url;

const SECRET_MANAGER_MONGO = config.mongodb.secretManagerMongo;
const SECRET_MANAGER_MONGO_KEY = config.mongodb.secretManagerMongoKey;
const SECRET_MANAGER_MONGO_DATABASE = config.mongodb.secretManagerMongoDatabase;

interface ConnectionPromiseOptions {
  mongoUri?: string;
  dbName?: string;
  clusterId?: string;
}

const connectionPromise = async ({
  mongoUri,
  dbName,
  clusterId,
}: ConnectionPromiseOptions = {}) => {
  if (LOCAL === 'true') {
    logger.info(`Create database connection to local server: ${mongoUri || MONGO_URL}, database: ${dbName || 'local'}`);
    await database.connect({
      connectionStringSource: 'DIRECT_URI',
      mongoUri: mongoUri || MONGO_URL,
      database: dbName || 'local',
      clusterId,
    });
  } else {
    logger.info(`Create database connection to: ${SECRET_MANAGER_MONGO_KEY}`);
    // Note: GCP Secret Manager or AWS Secret Manager implementation would go here
    // For now, we'll use direct connection as fallback
    logger.warn('GCP Secret Manager or AWS Secret Manager not implemented, using direct connection');
    await database.connect({
      connectionStringSource: 'DIRECT_URI',
      mongoUri: mongoUri || MONGO_URL,
      database: dbName || SECRET_MANAGER_MONGO_DATABASE || 'local',
      clusterId,
    });
  }
  
  const connections = database.getConnections();
  const info = Object.values(connections).map((conn) => {
    const { database: db, connectionStatus } = conn;
    return { db, connectionStatus };
  });
  logger.info(JSON.stringify(info));
};

const getConnections = () => database.getConnections();

const enableDebugMode = () => database.enableDebugMode();

const ObjectId = (str?: string) => database.ObjectId(str);

const startSession = (db?: string) => database.startSession(db);

export {
  connectionPromise,
  getConnections,
  enableDebugMode,
  ObjectId,
  startSession,
  database,
};
