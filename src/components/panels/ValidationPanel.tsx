import type { ValidationError } from '../../types/workflow.types';
import { CheckCircle2, AlertCircle, AlertTriangle, ArrowUpRight } from 'lucide-react';
import './ValidationPanel.css';

interface ValidationPanelProps {
  errors: ValidationError[];
  nodeCount: number;
  onSelectNode: (nodeId: string) => void;
}

export default function ValidationPanel({
  errors,
  nodeCount,
  onSelectNode,
}: ValidationPanelProps) {
  if (nodeCount === 0) {
    return (
      <div className="validation-empty">
        <CheckCircle2 size={30} strokeWidth={1.5} />
        <h4>Canvas is empty</h4>
        <p>Add nodes or load a template to see live structural validation checks.</p>
      </div>
    );
  }

  const criticalErrors = errors.filter((e) => e.severity === 'error');
  const warnings = errors.filter((e) => e.severity === 'warning');

  if (errors.length === 0) {
    return (
      <div className="validation-all-clear">
        <div className="all-clear-icon">
          <CheckCircle2 size={28} />
        </div>
        <h4>All validation checks pass</h4>
        <p>
          Your workflow has a valid Start node, acyclic connections, and properly configured steps.
        </p>
      </div>
    );
  }

  return (
    <div className="validation-drawer-body">
      {criticalErrors.length > 0 && (
        <div className="issue-group">
          <div className="issue-group-title error tabular-nums">
            Errors ({criticalErrors.length})
          </div>
          {criticalErrors.map((err, index) => (
            <button
              type="button"
              key={`err-${index}`}
              className={`issue-card error ${err.nodeId ? 'clickable' : ''}`}
              onClick={() => err.nodeId && onSelectNode(err.nodeId)}
              disabled={!err.nodeId}
            >
              <AlertCircle size={15} className="issue-icon" />
              <span className="issue-msg">{err.message}</span>
              {err.nodeId && <ArrowUpRight size={14} className="issue-jump" />}
            </button>
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="issue-group">
          <div className="issue-group-title warning tabular-nums">
            Warnings ({warnings.length})
          </div>
          {warnings.map((warn, index) => (
            <button
              type="button"
              key={`warn-${index}`}
              className={`issue-card warning ${warn.nodeId ? 'clickable' : ''}`}
              onClick={() => warn.nodeId && onSelectNode(warn.nodeId)}
              disabled={!warn.nodeId}
            >
              <AlertTriangle size={15} className="issue-icon" />
              <span className="issue-msg">{warn.message}</span>
              {warn.nodeId && <ArrowUpRight size={14} className="issue-jump" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
