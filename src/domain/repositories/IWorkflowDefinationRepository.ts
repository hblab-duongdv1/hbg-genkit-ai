import { WorkflowDefinition } from '../entities/workflow';

export interface IWorkflowDefinitionRepository {
  getDefinition(type: string): Promise<WorkflowDefinition | null>;
  saveDefinition(definition: WorkflowDefinition): Promise<WorkflowDefinition>;
  getAllDefinitions(): Promise<WorkflowDefinition[]>;
}
