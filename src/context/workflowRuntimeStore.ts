import { createContext, useContext } from 'react';
import type { ValidationError, NodeSimulationStatus, NodeType } from '../types/workflow.types';

export interface NodeValidationStatus {
  errors: ValidationError[];
  warnings: ValidationError[];
}

export interface WorkflowRuntimeContextValue {
  validationByNodeId: Record<string, NodeValidationStatus>;
  simulationStatusByNodeId: Record<string, NodeSimulationStatus>;
  isSimulating: boolean;
  onSelectNode: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSpliceNodeOnEdge: (edgeId: string, nodeType: NodeType) => void;
}

export const WorkflowRuntimeContext = createContext<WorkflowRuntimeContextValue>({
  validationByNodeId: {},
  simulationStatusByNodeId: {},
  isSimulating: false,
  onSelectNode: () => {},
  onDuplicateNode: () => {},
  onDeleteNode: () => {},
  onDeleteEdge: () => {},
  onSpliceNodeOnEdge: () => {},
});

export function useWorkflowRuntime() {
  return useContext(WorkflowRuntimeContext);
}
