import { CrawlData } from '../entities/crawl';

export interface ICrawlRepository {
  save(data: CrawlData): Promise<CrawlData>;
  getById(id: string): Promise<CrawlData | null>;
  getByUrl(url: string): Promise<CrawlData | null>;
  getAll(limit?: number, offset?: number): Promise<CrawlData[]>;
  delete(id: string): Promise<void>;
}