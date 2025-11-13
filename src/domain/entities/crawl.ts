export interface CrawlData {
  id: string;
  url: string;
  title: string;
  content: string;
  summary?: string;
  metadata: CrawlDataMetadata;
  processedAt?: Date;
}

export interface CrawlDataMetadata {
  author?: string;
  publishedDate?: Date;
  tags?: string[];
  categories?: string[];
  images?: string[];
  links?: string[];
  wordCount?: number;
  readingTime?: number;
  language?: string;
  country?: string;
  region?: string;
  crawledAt?: Date;
}

export interface CrawlResult {
  success: boolean;
  data?: CrawlData;
  error?: string;
  retryCount: number;
  duration: number;
}

export interface SummaryResult {
  success: boolean;
  summary?: string;
  keyPoints?: string[];
  sentiment?: 'positive' | 'negative' | 'neutral';
  confidence?: number;
  error?: string;
  duration: number;
}
