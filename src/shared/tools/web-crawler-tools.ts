import axios, { AxiosResponse, AxiosError } from 'axios';
import * as cheerio from 'cheerio';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import Logger from '../utils/logger';

const logger = Logger.getInstance();

// Crawler Schemas
export const CrawlerOptionsSchema = z.object({
  includeImages: z.boolean().optional().default(false),
  includeLinks: z.boolean().optional().default(false),
  maxRetries: z.number().min(1).max(10).optional().default(3),
  timeout: z.number().min(1000).max(60000).optional().default(30000),
  userAgent: z.string().optional(),
  followRedirects: z.boolean().optional().default(true),
  maxRedirects: z.number().min(0).max(10).optional().default(5),
  rateLimitDelay: z.number().min(0).max(5000).optional().default(1000),
});

export const CrawlResultSchema = z.object({
  success: z.boolean(),
  data: z.object({
    id: z.string(),
    url: z.string(),
    title: z.string(),
    content: z.string(),
    metadata: z.object({
      author: z.string().optional(),
      publishedDate: z.string().optional(),
      tags: z.array(z.string()).optional(),
      categories: z.array(z.string()).optional(),
      images: z.array(z.string()).optional(),
      links: z.array(z.string()).optional(),
      wordCount: z.number().optional(),
      readingTime: z.number().optional(),
      language: z.string().optional(),
      country: z.string().optional(),
      region: z.string().optional(),
      crawledAt: z.string().optional(),
      statusCode: z.number().optional(),
      contentType: z.string().optional(),
      contentLength: z.number().optional(),
    }).optional(),
    processedAt: z.string().optional(),
  }).optional(),
  error: z.string().optional(),
  retryCount: z.number(),
  duration: z.number(),
});

// Rate Limiter Class
class RateLimiter {
  private static instance: RateLimiter;
  private lastRequestTime: number = 0;
  private delay: number;

  private constructor(delay: number = 1000) {
    this.delay = delay;
  }

  public static getInstance(delay?: number): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter(delay);
    }
    return RateLimiter.instance;
  }

  public async wait(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.delay) {
      const waitTime = this.delay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }
}

// Web Crawler Tools Class
export class WebCrawlerTools {
  private static instance: WebCrawlerTools;
  private rateLimiter: RateLimiter;
  private defaultUserAgent: string;

  private constructor() {
    this.defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
    this.rateLimiter = RateLimiter.getInstance();
  }

  public static getInstance(): WebCrawlerTools {
    if (!WebCrawlerTools.instance) {
      WebCrawlerTools.instance = new WebCrawlerTools();
    }
    return WebCrawlerTools.instance;
  }

  // Main crawl method
  public async crawlWebsite(
    url: string, 
    options: Partial<z.infer<typeof CrawlerOptionsSchema>> = {}
  ): Promise<z.infer<typeof CrawlResultSchema>> {
    const startTime = Date.now();
    const requestId = `crawl-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info('Starting website crawl', {
      requestId,
      url,
      options,
    });

    try {
      // Validate options
      const validatedOptions = CrawlerOptionsSchema.parse(options);
      
      // Apply rate limiting
      await this.rateLimiter.wait();

      // Fetch HTML with retry logic
      const htmlData = await this.fetchHtmlWithRetry(url, validatedOptions, requestId);
      
      // Parse content
      const parsedData = await this.parseContent(htmlData.html, url, validatedOptions);
      
      const result: z.infer<typeof CrawlResultSchema> = {
        success: true,
        data: {
          ...parsedData,
          metadata: {
            ...parsedData.metadata,
            statusCode: htmlData.statusCode,
            contentType: htmlData.contentType,
            contentLength: htmlData.contentLength,
          },
        },
        retryCount: htmlData.retryCount,
        duration: Date.now() - startTime,
      };

      logger.info('Website crawl completed successfully', {
        requestId,
        url,
        title: parsedData.title,
        wordCount: parsedData.metadata?.wordCount,
        duration: result.duration,
      });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Website crawl failed', {
        requestId,
        url,
        error: errorMessage,
        duration: Date.now() - startTime,
      });

      return {
        success: false,
        error: errorMessage,
        retryCount: 0,
        duration: Date.now() - startTime,
      };
    }
  }

  // Fetch HTML with retry logic
  private async fetchHtmlWithRetry(
    url: string, 
    options: z.infer<typeof CrawlerOptionsSchema>,
    requestId: string
  ): Promise<{
    html: string;
    statusCode: number;
    contentType: string;
    contentLength: number;
    retryCount: number;
  }> {
    const maxRetries = options.maxRetries || 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.debug('Fetching HTML', {
          requestId,
          url,
          attempt,
          maxRetries,
        });

        const response: AxiosResponse<string> = await axios.get(url, {
          timeout: options.timeout,
          maxRedirects: options.maxRedirects,
          validateStatus: (status) => status < 400,
          headers: {
            'User-Agent': options.userAgent || this.defaultUserAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
            'Cache-Control': 'no-cache',
          },
        });

        logger.info('HTML fetched successfully', {
          requestId,
          url,
          attempt,
          statusCode: response.status,
          contentType: response.headers['content-type'],
          contentLength: response.data.length,
        });

        return {
          html: response.data,
          statusCode: response.status,
          contentType: response.headers['content-type'] || 'text/html',
          contentLength: response.data.length,
          retryCount: attempt - 1,
        };
      } catch (error) {
        lastError = error as Error;
        
        logger.warn('Fetch attempt failed', {
          requestId,
          url,
          attempt,
          maxRetries,
          error: error instanceof Error ? error.message : 'Unknown error',
        });

        if (attempt === maxRetries) {
          break;
        }

        // Exponential backoff with jitter
        const baseDelay = 1000 * Math.pow(2, attempt - 1);
        const jitter = Math.random() * 1000;
        const delay = Math.min(baseDelay + jitter, 10000);
        
        logger.debug('Waiting before retry', {
          requestId,
          delay,
          attempt,
        });
        
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError || new Error('Max retries exceeded');
  }

  // Parse content from HTML
  private async parseContent(
    html: string, 
    url: string, 
    options: z.infer<typeof CrawlerOptionsSchema>
  ): Promise<{
    id: string;
    url: string;
    title: string;
    content: string;
    metadata: {
      author?: string;
      publishedDate?: string;
      tags?: string[];
      categories?: string[];
      images?: string[];
      links?: string[];
      wordCount?: number;
      readingTime?: number;
      language?: string;
      country?: string;
      region?: string;
      crawledAt?: string;
    };
    processedAt: string;
  }> {
    const $ = cheerio.load(html);
    
    // Extract title
    const title = this.extractTitle($);
    
    // Extract main content
    const content = this.extractContent($);
    
    // Extract metadata
    const metadata = this.extractMetadata($, options);
    
    // Calculate reading time (assuming 200 words per minute)
    const wordCount = content.split(/\s+/).length;
    const readingTime = Math.ceil(wordCount / 200);

    return {
      id: randomUUID(),
      url,
      title,
      content,
      metadata: {
        ...metadata,
        publishedDate: metadata.publishedDate ? metadata.publishedDate.toISOString() : undefined,
        wordCount,
        readingTime,
        language: this.detectLanguage(content),
        crawledAt: new Date().toISOString(),
      },
      processedAt: new Date().toISOString(),
    };
  }

  // Extract title from HTML
  private extractTitle($: cheerio.CheerioAPI): string {
    const titleSelectors = [
      'h1',
      'title',
      '.article-title',
      '.post-title',
      '.entry-title',
      '[data-testid="title"]',
      '.headline',
      '.page-title',
    ];

    for (const selector of titleSelectors) {
      const title = $(selector).first().text().trim();
      if (title && title.length > 0 && title.length < 200) {
        return title;
      }
    }

    return 'Untitled';
  }

  // Extract main content from HTML
  private extractContent($: cheerio.CheerioAPI): string {
    const contentSelectors = [
      'article',
      '.article-content',
      '.post-content',
      '.entry-content',
      '.content',
      'main',
      '.main-content',
      '[data-testid="content"]',
      '.post-body',
      '.article-body',
    ];

    for (const selector of contentSelectors) {
      const content = $(selector).first();
      if (content.length > 0) {
        // Remove unwanted elements
        content.find('script, style, nav, header, footer, aside, .advertisement, .ads, .sidebar').remove();
        
        // Extract text content
        const text = content.text().trim();
        if (text && text.length > 100) {
          return text;
        }
      }
    }

    // Fallback: extract from body
    const body = $('body');
    body.find('script, style, nav, header, footer, aside, .advertisement, .ads, .sidebar').remove();
    return body.text().trim();
  }

  // Extract metadata from HTML
  private extractMetadata($: cheerio.CheerioAPI, options: z.infer<typeof CrawlerOptionsSchema>): {
    author?: string;
    publishedDate?: Date;
    tags?: string[];
    categories?: string[];
    images?: string[];
    links?: string[];
  } {
    const metadata: any = {};

    // Extract author
    const authorSelectors = [
      '.author',
      '.byline',
      '[rel="author"]',
      '.post-author',
      '.article-author',
      '.writer',
      '[data-author]',
    ];

    for (const selector of authorSelectors) {
      const author = $(selector).first().text().trim();
      if (author && author.length > 0) {
        metadata.author = author;
        break;
      }
    }

    // Extract published date
    const dateSelectors = [
      'time[datetime]',
      '.published-date',
      '.post-date',
      '.article-date',
      '[data-testid="date"]',
      '.date',
      '.timestamp',
    ];

    for (const selector of dateSelectors) {
      const dateElement = $(selector).first();
      const dateText = dateElement.attr('datetime') || dateElement.text().trim();
      if (dateText) {
        const date = new Date(dateText);
        if (!isNaN(date.getTime())) {
          metadata.publishedDate = date;
          break;
        }
      }
    }

    // Extract tags/categories
    const tags: string[] = [];
    $('.tag, .category, .label, .topic').each((_, element) => {
      const tag = $(element).text().trim();
      if (tag && tag.length > 0 && tag.length < 50) {
        tags.push(tag);
      }
    });
    if (tags.length > 0) {
      metadata.tags = tags.slice(0, 10); // Limit to 10 tags
    }

    // Extract images if requested
    if (options.includeImages) {
      const images: string[] = [];
      $('img').each((_, element) => {
        const src = $(element).attr('src');
        if (src && src.startsWith('http')) {
          images.push(src);
        }
      });
      if (images.length > 0) {
        metadata.images = images.slice(0, 20); // Limit to 20 images
      }
    }

    // Extract links if requested
    if (options.includeLinks) {
      const links: string[] = [];
      $('a[href]').each((_, element) => {
        const href = $(element).attr('href');
        if (href && href.startsWith('http')) {
          links.push(href);
        }
      });
      if (links.length > 0) {
        metadata.links = links.slice(0, 50); // Limit to 50 links
      }
    }

    return metadata;
  }

  // Detect language from text
  private detectLanguage(text: string): string {
    const englishWords = ['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were'];
    const vietnameseWords = ['và', 'của', 'trong', 'với', 'từ', 'đến', 'cho', 'về', 'tại', 'bởi', 'là', 'có', 'được', 'sẽ', 'đã'];
    const chineseWords = ['的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很'];
    
    const words = text.toLowerCase().split(/\s+/);
    const englishCount = words.filter(word => englishWords.includes(word)).length;
    const vietnameseCount = words.filter(word => vietnameseWords.includes(word)).length;
    const chineseCount = words.filter(word => chineseWords.includes(word)).length;
    
    if (chineseCount > englishCount && chineseCount > vietnameseCount) {
      return 'zh';
    } else if (vietnameseCount > englishCount) {
      return 'vi';
    }
    
    return 'en';
  }

  // Batch crawl multiple URLs
  public async crawlMultipleWebsites(
    urls: string[],
    options: Partial<z.infer<typeof CrawlerOptionsSchema>> = {}
  ): Promise<z.infer<typeof CrawlResultSchema>[]> {
    const results: z.infer<typeof CrawlResultSchema>[] = [];
    
    logger.info('Starting batch crawl', {
      urlCount: urls.length,
      options,
    });

    for (const url of urls) {
      try {
        const result = await this.crawlWebsite(url, options);
        results.push(result);
        
        // Add delay between requests
        if (options.rateLimitDelay && options.rateLimitDelay > 0) {
          await new Promise(resolve => setTimeout(resolve, options.rateLimitDelay));
        }
      } catch (error) {
        logger.error('Batch crawl failed for URL', {
          url,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        
        results.push({
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          retryCount: 0,
          duration: 0,
        });
      }
    }

    logger.info('Batch crawl completed', {
      totalUrls: urls.length,
      successfulCrawls: results.filter(r => r.success).length,
      failedCrawls: results.filter(r => !r.success).length,
    });

    return results;
  }

  // Validate URL
  public validateUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return ['http:', 'https:'].includes(urlObj.protocol);
    } catch {
      return false;
    }
  }

  // Extract domain from URL
  public extractDomain(url: string): string | null {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch {
      return null;
    }
  }
}
