import { WorkflowExecution, WorkflowStatus } from '../entities/workflow';

export interface IWorkflowRepository {
  createExecution(execution: WorkflowExecution): Promise<WorkflowExecution>;
  getExecution(id: string): Promise<WorkflowExecution | null>;
  updateExecution(execution: WorkflowExecution): Promise<WorkflowExecution>;
  getExecutionsByStatus(status: WorkflowStatus): Promise<WorkflowExecution[]>;
  deleteExecution(id: string): Promise<void>;
}