import { Suspense, lazy } from 'react';
import type {
  WorkflowNode,
  WorkflowEdge,
  WorkflowNodeData,
  WorkflowEdgeData,
  ValidationError,
  NodeSimulationStatus,
} from '../../types/workflow.types';
import NodeEditPanel from './NodeEditPanel';
import EdgeEditPanel from './EdgeEditPanel';
import ValidationPanel from './ValidationPanel';
import { X, SlidersHorizontal, Play, AlertTriangle } from 'lucide-react';
import './StudioDrawer.css';

const SimulationPanel = lazy(() => import('./SimulationPanel'));

export type DrawerTab = 'inspect' | 'simulate' | 'issues';

interface StudioDrawerProps {
  isOpen: boolean;
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  selectedNode: WorkflowNode | null;
  selectedEdge: WorkflowEdge | null;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  validationErrors: ValidationError[];
  onUpdateNode: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<WorkflowEdgeData>) => void;
  onCommitHistory: () => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSimulationStateChange: (statusMap: Record<string, NodeSimulationStatus>, running: boolean) => void;
  onFocusNode: (nodeId: string) => void;
}

export default function StudioDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  selectedNode,
  selectedEdge,
  nodes,
  edges,
  validationErrors,
  onUpdateNode,
  onUpdateEdge,
  onCommitHistory,
  onDuplicateNode,
  onDeleteNode,
  onDeleteEdge,
  onSimulationStateChange,
  onFocusNode,
}: StudioDrawerProps) {
  if (!isOpen) return null;

  const selectedNodeErrors = selectedNode
    ? validationErrors.filter((e) => e.nodeId === selectedNode.id)
    : [];

  const issueCount = validationErrors.length;

  return (
    <aside className="studio-drawer" aria-label="Workflow inspector and simulator">
      <div className="drawer-top">
        <div className="drawer-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inspect'}
            className={`drawer-tab ${activeTab === 'inspect' ? 'active' : ''}`}
            onClick={() => onTabChange('inspect')}
          >
            <SlidersHorizontal size={13} />
            <span>Inspect</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'simulate'}
            className={`drawer-tab ${activeTab === 'simulate' ? 'active' : ''}`}
            onClick={() => onTabChange('simulate')}
          >
            <Play size={13} />
            <span>Simulate</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'issues'}
            className={`drawer-tab ${activeTab === 'issues' ? 'active' : ''}`}
            onClick={() => onTabChange('issues')}
          >
            <AlertTriangle size={13} />
            <span>Issues</span>
            {issueCount > 0 && (
              <span className="drawer-badge tabular-nums">{issueCount}</span>
            )}
          </button>
        </div>

        <button
          type="button"
          className="drawer-close-btn"
          onClick={onClose}
          title="Close panel (Esc)"
          aria-label="Close right panel"
        >
          <X size={16} />
        </button>
      </div>

      {activeTab === 'inspect' && selectedNode && (
        <div className="drawer-context-strip">
          <span className={`context-type-pill type-${selectedNode.data.type}`}>
            {selectedNode.data.type}
          </span>
          <span className="context-node-id">{selectedNode.id}</span>
        </div>
      )}

      {activeTab === 'inspect' && !selectedNode && selectedEdge && (
        <div className="drawer-context-strip">
          <span className="context-type-pill type-task">connection</span>
          <span className="context-node-id">{selectedEdge.id}</span>
        </div>
      )}

      <div className="drawer-body">
        {activeTab === 'inspect' &&
          (selectedEdge && !selectedNode ? (
            <EdgeEditPanel
              key={selectedEdge.id}
              edge={selectedEdge}
              nodes={nodes}
              onUpdateEdge={onUpdateEdge}
              onDeleteEdge={onDeleteEdge}
            />
          ) : (
            <NodeEditPanel
              node={selectedNode}
              nodeErrors={selectedNodeErrors}
              onUpdate={onUpdateNode}
              onCommitHistory={onCommitHistory}
              onDuplicate={onDuplicateNode}
              onDelete={onDeleteNode}
            />
          ))}

        {activeTab === 'simulate' && (
          <Suspense fallback={<div className="drawer-loading">Loading Simulation Studio...</div>}>
            <SimulationPanel
              nodes={nodes}
              edges={edges}
              onSimulationStateChange={onSimulationStateChange}
              onFocusNode={onFocusNode}
              onOpenIssues={() => onTabChange('issues')}
            />
          </Suspense>
        )}

        {activeTab === 'issues' && (
          <ValidationPanel
            errors={validationErrors}
            nodeCount={nodes.length}
            onSelectNode={(nodeId) => {
              onFocusNode(nodeId);
              onTabChange('inspect');
            }}
          />
        )}
      </div>
    </aside>
  );
}
