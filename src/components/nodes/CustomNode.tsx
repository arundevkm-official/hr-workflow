import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { WorkflowNodeData, NodeType } from '../../types/workflow.types';
import { useWorkflowRuntime } from '../../context/workflowRuntimeStore';
import {
  PlayCircle,
  CheckSquare,
  UserCheck,
  Zap,
  StopCircle,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  XCircle,
  Copy,
  Trash2,
  User,
  Calendar,
  FileText,
  Clock,
} from 'lucide-react';
import './CustomNode.css';

interface CustomNodeProps {
  id: string;
  data: WorkflowNodeData;
  selected: boolean;
}

const NODE_STYLE: Record<
  NodeType,
  { color: string; tint: string; border: string; tag: string }
> = {
  start: {
    color: 'var(--node-start)',
    tint: 'var(--node-start-soft)',
    border: 'var(--node-start-border)',
    tag: 'Start',
  },
  task: {
    color: 'var(--node-task)',
    tint: 'var(--node-task-soft)',
    border: 'var(--node-task-border)',
    tag: 'Task',
  },
  approval: {
    color: 'var(--node-approval)',
    tint: 'var(--node-approval-soft)',
    border: 'var(--node-approval-border)',
    tag: 'Approval',
  },
  automated: {
    color: 'var(--node-automated)',
    tint: 'var(--node-automated-soft)',
    border: 'var(--node-automated-border)',
    tag: 'Automation',
  },
  end: {
    color: 'var(--node-end)',
    tint: 'var(--node-end-soft)',
    border: 'var(--node-end-border)',
    tag: 'End',
  },
};

function renderTypeIcon(type: NodeType) {
  switch (type) {
    case 'start':
      return <PlayCircle size={14} />;
    case 'task':
      return <CheckSquare size={14} />;
    case 'approval':
      return <UserCheck size={14} />;
    case 'automated':
      return <Zap size={14} />;
    case 'end':
      return <StopCircle size={14} />;
  }
}

function CustomNode({ id, data, selected }: CustomNodeProps) {
  const {
    validationByNodeId,
    simulationStatusByNodeId,
    onDuplicateNode,
    onDeleteNode,
  } = useWorkflowRuntime();

  const styleMeta = NODE_STYLE[data.type];
  const nodeValidation = validationByNodeId[id];
  const hasError = Boolean(nodeValidation?.errors?.length);
  const hasWarning = !hasError && Boolean(nodeValidation?.warnings?.length);
  const simStatus = simulationStatusByNodeId[id] || 'idle';

  const showTargetHandle = data.type !== 'start';
  const showSourceHandle = data.type !== 'end';
  const isApproval = data.type === 'approval';

  const validationTitle = hasError
    ? nodeValidation.errors.map((e) => e.message).join(' • ')
    : hasWarning
    ? nodeValidation.warnings.map((w) => w.message).join(' • ')
    : undefined;

  return (
    <div
      className={`studio-node type-${data.type} ${selected ? 'is-selected' : ''} ${
        hasError ? 'has-error' : hasWarning ? 'has-warning' : ''
      } sim-${simStatus}`}
      style={
        {
          '--node-accent': styleMeta.color,
          '--node-tint': styleMeta.tint,
          '--node-border': styleMeta.border,
        } as React.CSSProperties
      }
    >
      {showTargetHandle && (
        <Handle
          type="target"
          position={Position.Top}
          className="studio-handle"
          style={{ backgroundColor: styleMeta.color }}
        />
      )}

      <div className="studio-node-quick-actions nodrag nopan">
        <button
          type="button"
          className="node-quick-btn"
          title="Duplicate node (Cmd/Ctrl + D)"
          aria-label="Duplicate node"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicateNode(id);
          }}
        >
          <Copy size={12} />
        </button>
        <button
          type="button"
          className="node-quick-btn danger"
          title="Delete node"
          aria-label="Delete node"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteNode(id);
          }}
        >
          <Trash2 size={12} />
        </button>
      </div>

      <div className="studio-node-header">
        <div className="studio-node-type-badge">
          <span className="studio-node-icon">{renderTypeIcon(data.type)}</span>
          <span>{styleMeta.tag}</span>
        </div>

        <div className="studio-node-indicators">
          {simStatus === 'executing' && (
            <span className="sim-pill executing" title="Executing step">
              <Loader2 size={12} className="spin" />
            </span>
          )}
          {simStatus === 'completed' && (
            <span className="sim-pill completed" title="Step completed">
              <CheckCircle2 size={13} />
            </span>
          )}
          {simStatus === 'failed' && (
            <span className="sim-pill failed" title="Step failed">
              <XCircle size={13} />
            </span>
          )}
          {simStatus === 'idle' && hasError && (
            <span className="validation-dot error" title={validationTitle}>
              <AlertCircle size={14} />
            </span>
          )}
          {simStatus === 'idle' && hasWarning && (
            <span className="validation-dot warning" title={validationTitle}>
              <AlertTriangle size={14} />
            </span>
          )}
        </div>
      </div>

      <div className="studio-node-body">
        <div className="studio-node-title">{data.label || 'Untitled Step'}</div>
        {renderNodeBody(data)}
      </div>

      {isApproval && (
        <div className="approval-branch-hints" aria-hidden="true">
          <span className="branch-hint approved">Approved</span>
          <span className="branch-hint rejected">Rejected</span>
        </div>
      )}

      {showSourceHandle && !isApproval && (
        <Handle
          type="source"
          position={Position.Bottom}
          className="studio-handle"
          style={{ backgroundColor: styleMeta.color }}
        />
      )}

      {isApproval && (
        <>
          <Handle
            id="approved"
            type="source"
            position={Position.Bottom}
            className="studio-handle branch-handle"
            style={{ left: '32%', backgroundColor: '#059669' }}
            title="Approved branch"
          />
          <Handle
            id="rejected"
            type="source"
            position={Position.Bottom}
            className="studio-handle branch-handle"
            style={{ left: '68%', backgroundColor: '#e11d48' }}
            title="Rejected branch"
          />
        </>
      )}
    </div>
  );
}

function renderNodeBody(data: WorkflowNodeData) {
  switch (data.type) {
    case 'start': {
      const metaEntries = data.metadata ? Object.entries(data.metadata) : [];
      return (
        <>
          {data.title && data.title !== data.label && (
            <div className="studio-node-sub">{data.title}</div>
          )}
          {metaEntries.length > 0 && (
            <div className="studio-node-chips">
              {metaEntries.slice(0, 2).map(([k, v]) => (
                <span key={k} className="node-chip">
                  {k}: {v || '—'}
                </span>
              ))}
              {metaEntries.length > 2 && (
                <span className="node-chip muted">+{metaEntries.length - 2}</span>
              )}
            </div>
          )}
        </>
      );
    }
    case 'task': {
      const customCount = data.customFields ? Object.keys(data.customFields).length : 0;
      return (
        <>
          {data.description && (
            <div className="studio-node-sub line-clamp-2">{data.description}</div>
          )}
          <div className="studio-node-chips">
            <span className="node-chip">
              <User size={11} />
              {data.assignee || 'Unassigned'}
            </span>
            {data.dueDate && (
              <span className="node-chip tabular-nums">
                <Calendar size={11} />
                {data.dueDate}
              </span>
            )}
            {customCount > 0 && (
              <span className="node-chip muted tabular-nums">
                +{customCount} field{customCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </>
      );
    }
    case 'approval':
      return (
        <div className="studio-node-chips">
          <span className="node-chip accent-approval">
            <UserCheck size={11} />
            {data.approverRole || 'Unassigned'}
          </span>
          {data.autoApproveThreshold !== undefined && data.autoApproveThreshold > 0 && (
            <span className="node-chip success tabular-nums">
              Auto &le; ${data.autoApproveThreshold.toLocaleString()}
            </span>
          )}
          {data.slaHours !== undefined && data.slaHours > 0 && (
            <span className="node-chip muted tabular-nums">
              <Clock size={11} />
              {data.slaHours}h SLA
            </span>
          )}
        </div>
      );
    case 'automated': {
      const paramCount = data.parameters ? Object.keys(data.parameters).length : 0;
      return (
        <div className="studio-node-chips">
          {data.actionLabel ? (
            <span className="node-chip accent-automated">
              <Zap size={11} />
              {data.actionLabel}
            </span>
          ) : (
            <span className="node-chip warn-text">Select action…</span>
          )}
          {paramCount > 0 && (
            <span className="node-chip muted tabular-nums">
              {paramCount} param{paramCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      );
    }
    case 'end':
      return (
        <>
          <div className="studio-node-sub line-clamp-2">
            {data.endMessage || 'No completion message'}
          </div>
          {data.summaryFlag && (
            <div className="studio-node-chips">
              <span className="node-chip success">
                <FileText size={11} />
                Summary Report
              </span>
            </div>
          )}
        </>
      );
  }
}

export default memo(CustomNode);
