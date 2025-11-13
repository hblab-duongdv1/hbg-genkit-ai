export enum WorkflowStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum WorkflowType {
  CRAWL_TRAVEL_DATA = 'crawl_travel_data',
  SUMMARIZE_CONTENT = 'summarize_content',
  ANALYZE_SENTIMENT = 'analyze_sentiment',
}

export interface WorkflowStep {
  id: string;
  name: string;
  type: string;
  status: WorkflowStatus;
  input?: any;
  output?: any;
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
  retryCount: number;
  maxRetries: number;
}

export interface WorkflowExecution {
  id: string;
  type: WorkflowType;
  status: WorkflowStatus;
  steps: WorkflowStep[];
  input: any;
  output?: any;
  error?: string;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  metadata?: Record<string, any>;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  type: WorkflowType;
  description: string;
  steps: WorkflowStepDefinition[];
  retryPolicy?: RetryPolicy;
  timeout?: number;
}

export interface WorkflowStepDefinition {
  id: string;
  name: string;
  type: string;
  inputMapping?: Record<string, string>;
  outputMapping?: Record<string, string>;
  retryPolicy?: RetryPolicy;
  timeout?: number;
}

export interface RetryPolicy {
  maxRetries: number;
  backoffMultiplier: number;
  initialDelay: number;
  maxDelay: number;
}
