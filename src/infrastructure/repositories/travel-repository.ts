import { Db, Collection, ObjectId } from 'mongodb';
import { database } from '../services/database-connection';
import Logger from '../../shared/utils/logger';

export interface TravelDocument {
  _id?: ObjectId;
  title: string;
  description: string;
  location: string;
  price: number;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
}

export class TravelMongoRepository {
  private db: Db;
  private collection: Collection<TravelDocument>;
  private logger = Logger.getInstance();

  constructor() {
    this.db = database.getConnection()!;
    this.collection = this.db.collection<TravelDocument>('travels');
  }

  async create(travel: Omit<TravelDocument, '_id' | 'createdAt' | 'updatedAt'>): Promise<TravelDocument> {
    try {
      const now = new Date();
      const document: TravelDocument = {
        ...travel,
        _id: new ObjectId(),
        createdAt: now,
        updatedAt: now,
      };

      const result = await this.collection.insertOne(document);
      this.logger.info('Travel document created', { id: result.insertedId });
      
      return document;
    } catch (error) {
      this.logger.error('Failed to create travel document', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  async findById(id: string): Promise<TravelDocument | null> {
    try {
      const objectId = new ObjectId(id);
      const document = await this.collection.findOne({ _id: objectId });
      
      if (document) {
        this.logger.info('Travel document found', { id });
      } else {
        this.logger.warn('Travel document not found', { id });
      }
      
      return document;
    } catch (error) {
      this.logger.error('Failed to find travel document by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        id,
      });
      throw error;
    }
  }

  async findAll(limit = 10, skip = 0): Promise<TravelDocument[]> {
    try {
      const documents = await this.collection
        .find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray();

      this.logger.info('Travel documents retrieved', { 
        count: documents.length, 
        limit, 
        skip 
      });
      
      return documents;
    } catch (error) {
      this.logger.error('Failed to find travel documents', {
        error: error instanceof Error ? error.message : 'Unknown error',
        limit,
        skip,
      });
      throw error;
    }
  }

  async findByLocation(location: string, limit = 10, skip = 0): Promise<TravelDocument[]> {
    try {
      const documents = await this.collection
        .find({ location: { $regex: location, $options: 'i' } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray();

      this.logger.info('Travel documents found by location', { 
        location,
        count: documents.length, 
        limit, 
        skip 
      });
      
      return documents;
    } catch (error) {
      this.logger.error('Failed to find travel documents by location', {
        error: error instanceof Error ? error.message : 'Unknown error',
        location,
        limit,
        skip,
      });
      throw error;
    }
  }

  async update(id: string, updates: Partial<TravelDocument>): Promise<TravelDocument | null> {
    try {
      const objectId = new ObjectId(id);
      const updateData = {
        ...updates,
        updatedAt: new Date(),
      };

      const result = await this.collection.findOneAndUpdate(
        { _id: objectId },
        { $set: updateData },
        { returnDocument: 'after' }
      );

      if (result) {
        this.logger.info('Travel document updated', { id });
      } else {
        this.logger.warn('Travel document not found for update', { id });
      }
      
      return result;
    } catch (error) {
      this.logger.error('Failed to update travel document', {
        error: error instanceof Error ? error.message : 'Unknown error',
        id,
      });
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      const objectId = new ObjectId(id);
      const result = await this.collection.deleteOne({ _id: objectId });
      
      const deleted = result.deletedCount > 0;
      
      if (deleted) {
        this.logger.info('Travel document deleted', { id });
      } else {
        this.logger.warn('Travel document not found for deletion', { id });
      }
      
      return deleted;
    } catch (error) {
      this.logger.error('Failed to delete travel document', {
        error: error instanceof Error ? error.message : 'Unknown error',
        id,
      });
      throw error;
    }
  }

  async search(query: string, limit = 10, skip = 0): Promise<TravelDocument[]> {
    try {
      const documents = await this.collection
        .find({
          $or: [
            { title: { $regex: query, $options: 'i' } },
            { description: { $regex: query, $options: 'i' } },
            { location: { $regex: query, $options: 'i' } },
          ],
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray();

      this.logger.info('Travel documents found by search', { 
        query,
        count: documents.length, 
        limit, 
        skip 
      });
      
      return documents;
    } catch (error) {
      this.logger.error('Failed to search travel documents', {
        error: error instanceof Error ? error.message : 'Unknown error',
        query,
        limit,
        skip,
      });
      throw error;
    }
  }

  async count(): Promise<number> {
    try {
      const count = await this.collection.countDocuments();
      this.logger.info('Travel documents count retrieved', { count });
      return count;
    } catch (error) {
      this.logger.error('Failed to count travel documents', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }
}
