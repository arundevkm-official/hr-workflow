import type {
  WorkflowNode,
  WorkflowEdge,
  SimulationMode,
  ApprovalDecisionOverride,
} from './workflow.types';

export interface AutomationAction {
  id: string;
  label: string;
  params: string[];
  description?: string;
}

export interface SimulationStep {
  stepNumber: number;
  nodeId: string;
  nodeType: string;
  nodeTitle: string;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  timestamp: string;
  details?: string;
  resolvedPayload?: Record<string, string>;
  branchTaken?: 'approved' | 'rejected';
  error?: string;
}

export interface SimulationResult {
  workflowId: string;
  status: 'success' | 'failed' | 'partial';
  steps: SimulationStep[];
  errors: string[];
  executionTime: number;
  summary: string;
  summaryReport?: string;
}

export interface SimulationOptions {
  mode?: SimulationMode;
  requestAmount?: number;
  context?: Record<string, string>;
  approvalDecisions?: Record<string, ApprovalDecisionOverride>;
}

export interface SimulationRequest {
  workflow: {
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
  };
  options?: SimulationOptions;
}
