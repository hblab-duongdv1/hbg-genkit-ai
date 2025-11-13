import { createHash } from 'crypto';
import Logger from '../utils/logger';

const logger = Logger.getInstance();

// Cache Configuration
export interface CacheConfig {
  ttl: number; // Time to live in milliseconds
  maxSize: number; // Maximum number of entries
  cleanupInterval: number; // Cleanup interval in milliseconds
}

// Cache Entry
interface CacheEntry<T> {
  value: T;
  timestamp: number;
  ttl: number;
  accessCount: number;
  lastAccessed: number;
}

// Cache Statistics
export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  maxSize: number;
  hitRate: number;
  oldestEntry: number;
  newestEntry: number;
}

// Generic Cache Class
export class Cache<T> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private config: CacheConfig;
  private stats = {
    hits: 0,
    misses: 0,
  };
  private cleanupTimer?: NodeJS.Timeout;

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = {
      ttl: config.ttl || 300000, // 5 minutes default
      maxSize: config.maxSize || 1000,
      cleanupInterval: config.cleanupInterval || 60000, // 1 minute default
    };

    this.startCleanupTimer();
    logger.info('Cache initialized', {
      ttl: this.config.ttl,
      maxSize: this.config.maxSize,
      cleanupInterval: this.config.cleanupInterval,
    });
  }

  // Set a value in cache
  public set(key: string, value: T, ttl?: number): void {
    const now = Date.now();
    const entryTtl = ttl || this.config.ttl;

    // Remove oldest entries if cache is full
    if (this.cache.size >= this.config.maxSize) {
      this.evictOldest();
    }

    this.cache.set(key, {
      value,
      timestamp: now,
      ttl: entryTtl,
      accessCount: 0,
      lastAccessed: now,
    });

    logger.debug('Cache entry set', {
      key: this.hashKey(key),
      ttl: entryTtl,
      cacheSize: this.cache.size,
    });
  }

  // Get a value from cache
  public get(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      logger.debug('Cache miss', {
        key: this.hashKey(key),
        hits: this.stats.hits,
        misses: this.stats.misses,
      });
      return null;
    }

    const now = Date.now();
    
    // Check if entry has expired
    if (now - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      this.stats.misses++;
      logger.debug('Cache entry expired', {
        key: this.hashKey(key),
        age: now - entry.timestamp,
        ttl: entry.ttl,
      });
      return null;
    }

    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = now;
    this.stats.hits++;

    logger.debug('Cache hit', {
      key: this.hashKey(key),
      accessCount: entry.accessCount,
      hits: this.stats.hits,
      misses: this.stats.misses,
    });

    return entry.value;
  }

  // Check if key exists and is not expired
  public has(key: string): boolean {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return false;
    }

    const now = Date.now();
    return now - entry.timestamp <= entry.ttl;
  }

  // Delete a specific key
  public delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    
    if (deleted) {
      logger.debug('Cache entry deleted', {
        key: this.hashKey(key),
        cacheSize: this.cache.size,
      });
    }

    return deleted;
  }

  // Clear all entries
  public clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.stats.hits = 0;
    this.stats.misses = 0;
    
    logger.info('Cache cleared', {
      previousSize: size,
    });
  }

  // Get cache statistics
  public getStats(): CacheStats {
    const entries = Array.from(this.cache.values());
    const timestamps = entries.map(entry => entry.timestamp);
    
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      size: this.cache.size,
      maxSize: this.config.maxSize,
      hitRate: this.stats.hits / (this.stats.hits + this.stats.misses) || 0,
      oldestEntry: timestamps.length > 0 ? Math.min(...timestamps) : 0,
      newestEntry: timestamps.length > 0 ? Math.max(...timestamps) : 0,
    };
  }

  // Get all keys
  public keys(): string[] {
    return Array.from(this.cache.keys());
  }

  // Get cache size
  public size(): number {
    return this.cache.size;
  }

  // Private methods
  private evictOldest(): void {
    let oldestKey = '';
    let oldestTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      logger.debug('Evicted oldest cache entry', {
        key: this.hashKey(oldestKey),
        lastAccessed: oldestTime,
      });
    }
  }

  private cleanup(): void {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      logger.debug('Cache cleanup completed', {
        cleanedEntries: cleanedCount,
        remainingEntries: this.cache.size,
      });
    }
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  private hashKey(key: string): string {
    return createHash('md5').update(key).digest('hex').substring(0, 8);
  }

  // Cleanup on destroy
  public destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.clear();
    logger.info('Cache destroyed');
  }
}

// AI Response Cache Manager
export class AIResponseCacheManager {
  private static instance: AIResponseCacheManager;
  private textGenerationCache: Cache<string>;
  private summarizationCache: Cache<any>;
  private sentimentCache: Cache<any>;
  private contentAnalysisCache: Cache<any>;
  private chatCache: Cache<any>;

  private constructor() {
    // Different TTL for different types of AI responses
    this.textGenerationCache = new Cache<string>({
      ttl: 300000, // 5 minutes
      maxSize: 500,
    });

    this.summarizationCache = new Cache<any>({
      ttl: 1800000, // 30 minutes
      maxSize: 200,
    });

    this.sentimentCache = new Cache<any>({
      ttl: 3600000, // 1 hour
      maxSize: 300,
    });

    this.contentAnalysisCache = new Cache<any>({
      ttl: 1800000, // 30 minutes
      maxSize: 200,
    });

    this.chatCache = new Cache<any>({
      ttl: 600000, // 10 minutes
      maxSize: 1000,
    });

    logger.info('AI Response Cache Manager initialized');
  }

  public static getInstance(): AIResponseCacheManager {
    if (!AIResponseCacheManager.instance) {
      AIResponseCacheManager.instance = new AIResponseCacheManager();
    }
    return AIResponseCacheManager.instance;
  }

  // Generate cache key for AI requests
  private generateCacheKey(type: string, input: any): string {
    const inputString = JSON.stringify(input);
    return `${type}:${createHash('md5').update(inputString).digest('hex')}`;
  }

  // Text Generation Cache
  public getTextGeneration(input: any): string | null {
    const key = this.generateCacheKey('text-generation', input);
    return this.textGenerationCache.get(key);
  }

  public setTextGeneration(input: any, result: string): void {
    const key = this.generateCacheKey('text-generation', input);
    this.textGenerationCache.set(key, result);
  }

  // Summarization Cache
  public getSummarization(input: any): any | null {
    const key = this.generateCacheKey('summarization', input);
    return this.summarizationCache.get(key);
  }

  public setSummarization(input: any, result: any): void {
    const key = this.generateCacheKey('summarization', input);
    this.summarizationCache.set(key, result);
  }

  // Sentiment Analysis Cache
  public getSentimentAnalysis(input: any): any | null {
    const key = this.generateCacheKey('sentiment-analysis', input);
    return this.sentimentCache.get(key);
  }

  public setSentimentAnalysis(input: any, result: any): void {
    const key = this.generateCacheKey('sentiment-analysis', input);
    this.sentimentCache.set(key, result);
  }

  // Content Analysis Cache
  public getContentAnalysis(input: any): any | null {
    const key = this.generateCacheKey('content-analysis', input);
    return this.contentAnalysisCache.get(key);
  }

  public setContentAnalysis(input: any, result: any): void {
    const key = this.generateCacheKey('content-analysis', input);
    this.contentAnalysisCache.set(key, result);
  }

  // Chat Cache
  public getChatResponse(input: any): any | null {
    const key = this.generateCacheKey('chat-response', input);
    return this.chatCache.get(key);
  }

  public setChatResponse(input: any, result: any): void {
    const key = this.generateCacheKey('chat-response', input);
    this.chatCache.set(key, result);
  }

  // Get all cache statistics
  public getAllStats(): {
    textGeneration: CacheStats;
    summarization: CacheStats;
    sentiment: CacheStats;
    contentAnalysis: CacheStats;
    chat: CacheStats;
  } {
    return {
      textGeneration: this.textGenerationCache.getStats(),
      summarization: this.summarizationCache.getStats(),
      sentiment: this.sentimentCache.getStats(),
      contentAnalysis: this.contentAnalysisCache.getStats(),
      chat: this.chatCache.getStats(),
    };
  }

  // Clear all caches
  public clearAll(): void {
    this.textGenerationCache.clear();
    this.summarizationCache.clear();
    this.sentimentCache.clear();
    this.contentAnalysisCache.clear();
    this.chatCache.clear();
    
    logger.info('All AI response caches cleared');
  }

  // Destroy all caches
  public destroy(): void {
    this.textGenerationCache.destroy();
    this.summarizationCache.destroy();
    this.sentimentCache.destroy();
    this.contentAnalysisCache.destroy();
    this.chatCache.destroy();
    
    logger.info('AI Response Cache Manager destroyed');
  }
}
