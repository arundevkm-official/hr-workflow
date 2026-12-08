import { useState } from 'react';
import type { WorkflowEdge, WorkflowEdgeData, WorkflowNode, EdgeCondition } from '../../types/workflow.types';
import { Trash2, ArrowRight } from 'lucide-react';
import './NodeEditPanel.css';

interface EdgeEditPanelProps {
  edge: WorkflowEdge;
  nodes: WorkflowNode[];
  onUpdateEdge: (edgeId: string, patch: Partial<WorkflowEdgeData>) => void;
  onDeleteEdge: (edgeId: string) => void;
}

export default function EdgeEditPanel({
  edge,
  nodes,
  onUpdateEdge,
  onDeleteEdge,
}: EdgeEditPanelProps) {
  const sourceNode = nodes.find((n) => n.id === edge.source);
  const targetNode = nodes.find((n) => n.id === edge.target);
  const isFromApproval = sourceNode?.data.type === 'approval';

  const [condition, setCondition] = useState<EdgeCondition>(
    edge.data?.condition ??
      (edge.sourceHandle === 'rejected'
        ? 'rejected'
        : edge.sourceHandle === 'approved'
        ? 'approved'
        : 'always')
  );
  const [label, setLabel] = useState(edge.data?.label ?? '');

  const handleConditionChange = (nextCond: EdgeCondition) => {
    setCondition(nextCond);
    const defaultLabel =
      nextCond === 'approved' ? 'Approved' : nextCond === 'rejected' ? 'Rejected' : '';
    const nextLabel =
      label === '' || label === 'Approved' || label === 'Rejected' ? defaultLabel : label;
    setLabel(nextLabel);
    onUpdateEdge(edge.id, { condition: nextCond, label: nextLabel || undefined });
  };

  return (
    <div className="inspector-wrap">
      <div className="inspector-scroll">
        <div className="node-form">
          <div className="form-hint-block">
            <strong>{sourceNode?.data.label || edge.source}</strong>{' '}
            <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />{' '}
            <strong>{targetNode?.data.label || edge.target}</strong>
          </div>

          <div className="form-group">
            <label htmlFor={`edge-condition-${edge.id}`}>Routing Condition</label>
            <select
              id={`edge-condition-${edge.id}`}
              value={condition}
              onChange={(e) => handleConditionChange(e.target.value as EdgeCondition)}
            >
              <option value="always">Always Follow</option>
              <option value="approved">When Approved</option>
              <option value="rejected">When Rejected</option>
            </select>
            {!isFromApproval && condition !== 'always' && (
              <small>
                Tip: Conditional Approved/Rejected routing applies when the source node is an
                Approval Gate.
              </small>
            )}
          </div>

          <div className="form-group">
            <label htmlFor={`edge-label-${edge.id}`}>Badge Label</label>
            <input
              id={`edge-label-${edge.id}`}
              type="text"
              value={label}
              onChange={(e) => {
                const next = e.target.value;
                setLabel(next);
                onUpdateEdge(edge.id, { label: next || undefined });
              }}
              placeholder="Optional pill label (e.g., Approved)"
            />
          </div>
        </div>
      </div>

      <div className="inspector-footer">
        <button
          type="button"
          onClick={() => onDeleteEdge(edge.id)}
          className="footer-btn danger"
        >
          <Trash2 size={14} />
          Delete Connection
        </button>
      </div>
    </div>
  );
}
