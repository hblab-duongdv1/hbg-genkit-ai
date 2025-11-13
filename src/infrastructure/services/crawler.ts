import axios, { AxiosResponse } from 'axios';
import * as cheerio from 'cheerio';
import { randomUUID } from 'crypto';
import { CrawlData, CrawlDataMetadata, CrawlResult } from '../../domain/entities/crawl';
import ConfigManager from '../../shared/configs/app-config';
import Logger from '../../shared/utils/logger';

export interface CrawlerOptions {
  includeImages?: boolean;
  includeLinks?: boolean;
  maxRetries?: number;
  timeout?: number;
  userAgent?: string;
}

export class WebCrawlerService {
  private logger = Logger.getInstance();
  private config = ConfigManager.getInstance().getConfig();

  public async crawlTravelWebsite(url: string, options: CrawlerOptions = {}): Promise<CrawlResult> {
    const startTime = Date.now();
    const requestId = `crawl-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    this.logger.info('Starting web crawl', {
      requestId,
      url,
      options,
    });

    try {
      const html = await this.fetchHtml(url, options);
      const crawlData = await this.parseCrawlContent(html, url, options);
      
      const result: CrawlResult = {
        success: true,
        data: crawlData,
        retryCount: 0,
        duration: Date.now() - startTime,
      };

      this.logger.info('Web crawl completed successfully', {
        requestId,
        url,
        title: crawlData.title,
        wordCount: crawlData.metadata.wordCount,
        duration: Date.now() - startTime,
      });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      this.logger.error('Web crawl failed', {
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

  private async fetchHtml(url: string, options: CrawlerOptions): Promise<string> {
    const maxRetries = options.maxRetries || this.config.crawler.maxRetries;
    const timeout = options.timeout || this.config.crawler.timeout;
    const userAgent = options.userAgent || this.config.crawler.userAgent;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        this.logger.debug('Fetching HTML', {
          url,
          attempt,
          maxRetries,
        });

        const response: AxiosResponse<string> = await axios.get(url, {
          timeout,
          headers: {
            'User-Agent': userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
          },
        });

        if (response.status !== 200) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return response.data;
      } catch (error) {
        this.logger.warn('Fetch attempt failed', {
          url,
          attempt,
          maxRetries,
          error: error instanceof Error ? error.message : 'Unknown error',
        });

        if (attempt === maxRetries) {
          throw error;
        }

        // Exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw new Error('Max retries exceeded');
  }

  private async parseCrawlContent(html: string, url: string, options: CrawlerOptions): Promise<CrawlData> {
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

    const crawlData: CrawlData = {
      id: randomUUID(),
      url,
      title,
      content,
      metadata: {
        ...metadata,
        wordCount,
        readingTime,
        language: this.detectLanguage(content),
        crawledAt: new Date(),
      },
    };

    return crawlData;
  }

  private extractTitle($: cheerio.CheerioAPI): string {
    // Try different selectors for title
    const titleSelectors = [
      'h1',
      'title',
      '.article-title',
      '.post-title',
      '.entry-title',
      '[data-testid="title"]',
    ];

    for (const selector of titleSelectors) {
      const title = $(selector).first().text().trim();
      if (title && title.length > 0) {
        return title;
      }
    }

    return 'Untitled';
  }

  private extractContent($: cheerio.CheerioAPI): string {
    // Try different selectors for main content
    const contentSelectors = [
      'article',
      '.article-content',
      '.post-content',
      '.entry-content',
      '.content',
      'main',
      '.main-content',
      '[data-testid="content"]',
    ];

    for (const selector of contentSelectors) {
      const content = $(selector).first();
      if (content.length > 0) {
        // Remove script and style elements
        content.find('script, style, nav, header, footer, aside').remove();
        
        // Extract text content
        const text = content.text().trim();
        if (text && text.length > 100) { // Minimum content length
          return text;
        }
      }
    }

    // Fallback: extract from body
    const body = $('body');
    body.find('script, style, nav, header, footer, aside').remove();
    return body.text().trim();
  }

  private extractMetadata($: cheerio.CheerioAPI, options: CrawlerOptions): CrawlDataMetadata {
    const metadata: CrawlDataMetadata = {};

    // Extract author
    const authorSelectors = [
      '.author',
      '.byline',
      '[rel="author"]',
      '.post-author',
      '.article-author',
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
    $('.tag, .category, .label').each((_, element) => {
      const tag = $(element).text().trim();
      if (tag && tag.length > 0) {
        tags.push(tag);
      }
    });
    if (tags.length > 0) {
      metadata.tags = tags;
    }

    // Extract images if requested
    if (options.includeImages) {
      const images: string[] = [];
      $('img').each((_, element) => {
        const src = $(element).attr('src');
        if (src) {
          images.push(src);
        }
      });
      if (images.length > 0) {
        metadata.images = images;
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
        metadata.links = links;
      }
    }

    return metadata;
  }

  private detectLanguage(text: string): string {
    // Simple language detection based on common words
    const englishWords = ['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by'];
    const vietnameseWords = ['và', 'của', 'trong', 'với', 'từ', 'đến', 'cho', 'về', 'tại', 'bởi'];
    
    const words = text.toLowerCase().split(/\s+/);
    const englishCount = words.filter(word => englishWords.includes(word)).length;
    const vietnameseCount = words.filter(word => vietnameseWords.includes(word)).length;
    
    if (vietnameseCount > englishCount) {
      return 'vi';
    }
    
    return 'en';
  }
}
