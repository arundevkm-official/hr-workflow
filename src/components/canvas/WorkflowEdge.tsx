import { useState, memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import { Plus, X, CheckSquare, UserCheck, Zap } from 'lucide-react';
import type { WorkflowEdge, NodeType } from '../../types/workflow.types';
import { useWorkflowRuntime } from '../../context/workflowRuntimeStore';
import './WorkflowEdge.css';

function WorkflowEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
  selected,
}: EdgeProps<WorkflowEdge>) {
  const { onDeleteEdge, onSpliceNodeOnEdge } = useWorkflowRuntime();
  const [menuOpen, setMenuOpen] = useState(false);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const condition = data?.condition;
  const displayLabel =
    data?.label ||
    (condition === 'approved'
      ? 'Approved'
      : condition === 'rejected'
      ? 'Rejected'
      : undefined);

  const handleSplice = (type: NodeType) => {
    setMenuOpen(false);
    onSpliceNodeOnEdge(id, type);
  };

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      <EdgeLabelRenderer>
        <div
          className={`edge-overlay-wrap nodrag nopan ${selected ? 'is-selected' : ''} ${
            menuOpen ? 'menu-open' : ''
          }`}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
          }}
        >
          <div className="edge-pill-group">
            {displayLabel && (
              <span
                className={`edge-condition-pill ${
                  condition === 'approved'
                    ? 'approved'
                    : condition === 'rejected'
                    ? 'rejected'
                    : 'neutral'
                }`}
              >
                {displayLabel}
              </span>
            )}

            <div className="edge-hover-actions">
              <button
                type="button"
                className="edge-action-btn add"
                title="Insert step between nodes"
                aria-label="Insert step on connection"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((prev) => !prev);
                }}
              >
                <Plus size={12} />
              </button>
              <button
                type="button"
                className="edge-action-btn delete"
                title="Remove connection"
                aria-label="Delete connection"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteEdge(id);
                }}
              >
                <X size={12} />
              </button>
            </div>
          </div>

          {menuOpen && (
            <div className="edge-splice-menu" onClick={(e) => e.stopPropagation()}>
              <div className="splice-menu-title">Insert step</div>
              <button
                type="button"
                className="splice-option"
                onClick={() => handleSplice('task')}
              >
                <CheckSquare size={13} color="var(--node-task)" />
                <span>Human Task</span>
              </button>
              <button
                type="button"
                className="splice-option"
                onClick={() => handleSplice('approval')}
              >
                <UserCheck size={13} color="var(--node-approval)" />
                <span>Approval Gate</span>
              </button>
              <button
                type="button"
                className="splice-option"
                onClick={() => handleSplice('automated')}
              >
                <Zap size={13} color="var(--node-automated)" />
                <span>Automation</span>
              </button>
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(WorkflowEdgeComponent);
