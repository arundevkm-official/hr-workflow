import { useState, useMemo } from 'react';
import type {
  WorkflowNode,
  WorkflowNodeData,
  StartNodeData,
  TaskNodeData,
  ApprovalNodeData,
  AutomatedNodeData,
  EndNodeData,
  ValidationError,
} from '../../types/workflow.types';
import { useAutomations } from '../../hooks/useAutomations';
import { Plus, Trash2, Copy, AlertCircle, AlertTriangle, MousePointerClick } from 'lucide-react';
import './NodeEditPanel.css';

interface NodeEditPanelProps {
  node: WorkflowNode | null;
  nodeErrors?: ValidationError[];
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
  onDuplicate: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}

interface KeyValueRow {
  rowId: string;
  key: string;
  value: string;
}

const PRESET_ROLES = ['Manager', 'HRBP', 'Director', 'VP', 'C-Level', 'Finance', 'IT Security'];
const TEMPLATE_VARIABLES = [
  '{{employee_name}}',
  '{{employee_email}}',
  '{{employee_id}}',
  '{{department}}',
  '{{start_date}}',
  '{{end_date}}',
];
const MULTILINE_PARAMS = new Set(['body', 'message', 'description']);

let kvSeq = 1;
function toRows(record?: Record<string, string>): KeyValueRow[] {
  if (!record) return [];
  return Object.entries(record).map(([key, value]) => ({
    rowId: `kv-${kvSeq++}`,
    key,
    value,
  }));
}

function toRecord(rows: KeyValueRow[]): Record<string, string> {
  const result: Record<string, string> = {};
  rows.forEach((row) => {
    const trimmedKey = row.key.trim();
    if (trimmedKey) {
      result[trimmedKey] = row.value;
    }
  });
  return result;
}

function KeyValueEditor({
  label,
  rows,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
  onChange,
  onBlur,
}: {
  label: string;
  rows: KeyValueRow[];
  keyPlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
  onChange: (nextRows: KeyValueRow[]) => void;
  onBlur: () => void;
}) {
  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((r) => {
      const k = r.key.trim();
      if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
    });
    return new Set(
      Array.from(counts.entries())
        .filter(([, count]) => count > 1)
        .map(([k]) => k)
    );
  }, [rows]);

  const addRow = () => {
    onChange([...rows, { rowId: `kv-${kvSeq++}`, key: '', value: '' }]);
  };

  const updateRow = (rowId: string, patch: Partial<KeyValueRow>) => {
    onChange(rows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const removeRow = (rowId: string) => {
    onChange(rows.filter((r) => r.rowId !== rowId));
    onBlur();
  };

  return (
    <div className="form-group">
      <div className="form-label-row">
        <label>{label}</label>
        <button type="button" onClick={addRow} className="inline-add-btn">
          <Plus size={13} />
          Add
        </button>
      </div>
      {rows.length === 0 ? (
        <div className="kv-empty">No entries yet. Click Add to define fields.</div>
      ) : (
        <div className="kv-list">
          {rows.map((row) => {
            const isDuplicate = duplicateKeys.has(row.key.trim());
            return (
              <div key={row.rowId} className="key-value-pair">
                <input
                  type="text"
                  className={isDuplicate ? 'input-warn' : ''}
                  placeholder={keyPlaceholder}
                  value={row.key}
                  onChange={(e) => updateRow(row.rowId, { key: e.target.value })}
                  onBlur={onBlur}
                  aria-label={`${label} key`}
                />
                <input
                  type="text"
                  placeholder={valuePlaceholder}
                  value={row.value}
                  onChange={(e) => updateRow(row.rowId, { value: e.target.value })}
                  onBlur={onBlur}
                  aria-label={`${label} value`}
                />
                <button
                  type="button"
                  onClick={() => removeRow(row.rowId)}
                  className="kv-remove-btn"
                  title="Remove row"
                  aria-label="Remove row"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {duplicateKeys.size > 0 && (
        <div className="kv-dup-warning">
          <AlertTriangle size={13} />
          <span>Duplicate key ({Array.from(duplicateKeys).join(', ')}) — only the last value is saved.</span>
        </div>
      )}
      {addLabel && <small>{addLabel}</small>}
    </div>
  );
}

export default function NodeEditPanel({
  node,
  nodeErrors = [],
  onUpdate,
  onCommitHistory,
  onDuplicate,
  onDelete,
}: NodeEditPanelProps) {
  if (!node) {
    return (
      <div className="inspector-empty">
        <MousePointerClick size={32} strokeWidth={1.5} />
        <h4>No node or edge selected</h4>
        <p>Click any node or connection on the canvas to configure its properties.</p>
      </div>
    );
  }

  return (
    <div className="inspector-wrap">
      <div className="inspector-scroll">
        {nodeErrors.length > 0 && (
          <div className="inspector-issues-banner">
            {nodeErrors.map((err, idx) => (
              <div key={idx} className={`inspector-issue ${err.severity}`}>
                {err.severity === 'error' ? <AlertCircle size={14} /> : <AlertTriangle size={14} />}
                <span>{err.message}</span>
              </div>
            ))}
          </div>
        )}

        <NodeFormDispatcher
          key={node.id}
          node={node}
          onUpdate={onUpdate}
          onCommitHistory={onCommitHistory}
        />
      </div>

      <div className="inspector-footer">
        <button
          type="button"
          onClick={() => onDuplicate(node.id)}
          className="footer-btn secondary"
        >
          <Copy size={14} />
          Duplicate
        </button>
        <button
          type="button"
          onClick={() => onDelete(node.id)}
          className="footer-btn danger"
        >
          <Trash2 size={14} />
          Delete Node
        </button>
      </div>
    </div>
  );
}

function NodeFormDispatcher({
  node,
  onUpdate,
  onCommitHistory,
}: {
  node: WorkflowNode;
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
}) {
  switch (node.data.type) {
    case 'start':
      return <StartNodeForm node={node} onUpdate={onUpdate} onCommitHistory={onCommitHistory} />;
    case 'task':
      return <TaskNodeForm node={node} onUpdate={onUpdate} onCommitHistory={onCommitHistory} />;
    case 'approval':
      return <ApprovalNodeForm node={node} onUpdate={onUpdate} onCommitHistory={onCommitHistory} />;
    case 'automated':
      return <AutomatedNodeForm node={node} onUpdate={onUpdate} onCommitHistory={onCommitHistory} />;
    case 'end':
      return <EndNodeForm node={node} onUpdate={onUpdate} onCommitHistory={onCommitHistory} />;
  }
}

function StartNodeForm({
  node,
  onUpdate,
  onCommitHistory,
}: {
  node: WorkflowNode;
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
}) {
  const data = node.data as StartNodeData;
  const [title, setTitle] = useState(data.title);
  const [rows, setRows] = useState<KeyValueRow[]>(() => toRows(data.metadata));

  return (
    <div className="node-form">
      <div className="form-group">
        <label htmlFor={`start-title-${node.id}`}>Trigger Title *</label>
        <input
          id={`start-title-${node.id}`}
          type="text"
          value={title}
          onChange={(e) => {
            const nextTitle = e.target.value;
            setTitle(nextTitle);
            onUpdate(node.id, { title: nextTitle, label: nextTitle || 'Start' });
          }}
          onBlur={onCommitHistory}
          placeholder="e.g., New Employee Onboarding"
        />
      </div>

      <KeyValueEditor
        label="Trigger Metadata"
        rows={rows}
        keyPlaceholder="Key (e.g., department)"
        valuePlaceholder="Value (e.g., Engineering)"
        addLabel="Attach context variables injected when this workflow starts."
        onChange={(nextRows) => {
          setRows(nextRows);
          onUpdate(node.id, { metadata: toRecord(nextRows) });
        }}
        onBlur={onCommitHistory}
      />
    </div>
  );
}

function TaskNodeForm({
  node,
  onUpdate,
  onCommitHistory,
}: {
  node: WorkflowNode;
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
}) {
  const data = node.data as TaskNodeData;
  const [title, setTitle] = useState(data.title);
  const [description, setDescription] = useState(data.description || '');
  const [assignee, setAssignee] = useState(data.assignee || '');
  const [dueDate, setDueDate] = useState(data.dueDate || '');
  const [rows, setRows] = useState<KeyValueRow[]>(() => toRows(data.customFields));

  return (
    <div className="node-form">
      <div className="form-group">
        <label htmlFor={`task-title-${node.id}`}>Task Title *</label>
        <input
          id={`task-title-${node.id}`}
          type="text"
          value={title}
          onChange={(e) => {
            const val = e.target.value;
            setTitle(val);
            onUpdate(node.id, { title: val, label: val || 'Task' });
          }}
          onBlur={onCommitHistory}
          placeholder="e.g., Complete Background Check"
        />
      </div>

      <div className="form-group">
        <label htmlFor={`task-desc-${node.id}`}>Instructions</label>
        <textarea
          id={`task-desc-${node.id}`}
          value={description}
          onChange={(e) => {
            const val = e.target.value;
            setDescription(val);
            onUpdate(node.id, { description: val });
          }}
          onBlur={onCommitHistory}
          placeholder="Describe what the assignee needs to complete..."
          rows={3}
        />
      </div>

      <div className="form-row-2">
        <div className="form-group">
          <label htmlFor={`task-assignee-${node.id}`}>Assignee</label>
          <input
            id={`task-assignee-${node.id}`}
            type="text"
            value={assignee}
            onChange={(e) => {
              const val = e.target.value;
              setAssignee(val);
              onUpdate(node.id, { assignee: val });
            }}
            onBlur={onCommitHistory}
            placeholder="e.g., HR Specialist"
          />
        </div>

        <div className="form-group">
          <label htmlFor={`task-due-${node.id}`}>Due Date</label>
          <input
            id={`task-due-${node.id}`}
            type="date"
            value={dueDate}
            onChange={(e) => {
              const val = e.target.value;
              setDueDate(val);
              onUpdate(node.id, { dueDate: val });
            }}
            onBlur={onCommitHistory}
          />
        </div>
      </div>

      <KeyValueEditor
        label="Custom Fields"
        rows={rows}
        keyPlaceholder="Field name"
        valuePlaceholder="Default value"
        addLabel=""
        onChange={(nextRows) => {
          setRows(nextRows);
          onUpdate(node.id, { customFields: toRecord(nextRows) });
        }}
        onBlur={onCommitHistory}
      />
    </div>
  );
}

function ApprovalNodeForm({
  node,
  onUpdate,
  onCommitHistory,
}: {
  node: WorkflowNode;
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
}) {
  const data = node.data as ApprovalNodeData;
  const [title, setTitle] = useState(data.title);
  const [approverRole, setApproverRole] = useState(data.approverRole || 'Manager');
  const [customMode, setCustomMode] = useState(() =>
    Boolean(data.approverRole && !PRESET_ROLES.includes(data.approverRole))
  );
  const [autoApproveThreshold, setAutoApproveThreshold] = useState(data.autoApproveThreshold || 0);
  const [slaHours, setSlaHours] = useState(data.slaHours ?? 24);

  return (
    <div className="node-form">
      <div className="form-group">
        <label htmlFor={`approval-title-${node.id}`}>Approval Title *</label>
        <input
          id={`approval-title-${node.id}`}
          type="text"
          value={title}
          onChange={(e) => {
            const val = e.target.value;
            setTitle(val);
            onUpdate(node.id, { title: val, label: val || 'Approval' });
          }}
          onBlur={onCommitHistory}
          placeholder="e.g., Manager Approval"
        />
      </div>

      <div className="form-group">
        <div className="form-label-row">
          <label htmlFor={`approval-role-${node.id}`}>Approver Role *</label>
          <button
            type="button"
            className="inline-add-btn"
            onClick={() => setCustomMode((m) => !m)}
          >
            {customMode ? 'Use Presets' : 'Custom Role'}
          </button>
        </div>

        {customMode ? (
          <input
            id={`approval-role-${node.id}`}
            type="text"
            value={approverRole}
            onChange={(e) => {
              const val = e.target.value;
              setApproverRole(val);
              onUpdate(node.id, { approverRole: val });
            }}
            onBlur={onCommitHistory}
            placeholder="e.g., Security Officer"
          />
        ) : (
          <select
            id={`approval-role-${node.id}`}
            value={PRESET_ROLES.includes(approverRole) ? approverRole : 'Manager'}
            onChange={(e) => {
              const val = e.target.value;
              setApproverRole(val);
              onUpdate(node.id, { approverRole: val });
              onCommitHistory();
            }}
          >
            {PRESET_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="form-row-2">
        <div className="form-group">
          <label htmlFor={`approval-threshold-${node.id}`}>Auto-Approve ($)</label>
          <input
            id={`approval-threshold-${node.id}`}
            type="number"
            value={autoApproveThreshold}
            onChange={(e) => {
              const val = Math.max(0, Number(e.target.value) || 0);
              setAutoApproveThreshold(val);
              onUpdate(node.id, { autoApproveThreshold: val });
            }}
            onBlur={onCommitHistory}
            placeholder="0"
            min="0"
          />
        </div>

        <div className="form-group">
          <label htmlFor={`approval-sla-${node.id}`}>SLA Target (Hours)</label>
          <input
            id={`approval-sla-${node.id}`}
            type="number"
            value={slaHours}
            onChange={(e) => {
              const val = Math.max(0, Number(e.target.value) || 0);
              setSlaHours(val);
              onUpdate(node.id, { slaHours: val });
            }}
            onBlur={onCommitHistory}
            placeholder="24"
            min="0"
          />
        </div>
      </div>

      <small className="form-hint-block">
        Connect the green <strong>Approved</strong> or rose <strong>Rejected</strong> bottom handles
        to route outcomes conditionally.
      </small>
    </div>
  );
}

function AutomatedNodeForm({
  node,
  onUpdate,
  onCommitHistory,
}: {
  node: WorkflowNode;
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
}) {
  const data = node.data as AutomatedNodeData;
  const { automations, loading } = useAutomations();
  const [title, setTitle] = useState(data.title);
  const [actionId, setActionId] = useState(data.actionId || '');
  const [parameters, setParameters] = useState<Record<string, string>>(data.parameters || {});
  const [focusedParam, setFocusedParam] = useState<string | null>(null);

  const selectedAction = automations.find((a) => a.id === actionId);

  const handleActionChange = (nextActionId: string) => {
    setActionId(nextActionId);
    const nextAction = automations.find((a) => a.id === nextActionId);
    const nextParams: Record<string, string> = {};
    if (nextAction) {
      nextAction.params.forEach((param) => {
        nextParams[param] = parameters[param] ?? '';
      });
    }
    setParameters(nextParams);
    onUpdate(node.id, {
      actionId: nextActionId,
      actionLabel: nextAction?.label || '',
      parameters: nextParams,
    });
    onCommitHistory();
  };

  const updateParameter = (key: string, value: string) => {
    const nextParams = { ...parameters, [key]: value };
    setParameters(nextParams);
    onUpdate(node.id, { parameters: nextParams });
  };

  const paramKeys = selectedAction
    ? Array.from(new Set([...selectedAction.params, ...Object.keys(parameters)]))
    : Object.keys(parameters);

  const insertVariable = (variable: string) => {
    const targetParam =
      (focusedParam && paramKeys.includes(focusedParam) ? focusedParam : null) ||
      paramKeys[paramKeys.length - 1];
    if (!targetParam) return;
    const currentVal = parameters[targetParam] || '';
    const nextVal = currentVal ? `${currentVal} ${variable}` : variable;
    updateParameter(targetParam, nextVal);
  };

  return (
    <div className="node-form">
      <div className="form-group">
        <label htmlFor={`auto-title-${node.id}`}>Automation Title *</label>
        <input
          id={`auto-title-${node.id}`}
          type="text"
          value={title}
          onChange={(e) => {
            const val = e.target.value;
            setTitle(val);
            onUpdate(node.id, { title: val, label: val || 'Automation' });
          }}
          onBlur={onCommitHistory}
          placeholder="e.g., Send Welcome Email"
        />
      </div>

      <div className="form-group">
        <label htmlFor={`auto-action-${node.id}`}>Integration Action *</label>
        <select
          id={`auto-action-${node.id}`}
          value={actionId}
          onChange={(e) => handleActionChange(e.target.value)}
          disabled={loading}
        >
          <option value="">
            {loading ? 'Loading actions...' : 'Select an integration action...'}
          </option>
          {automations.map((action) => (
            <option key={action.id} value={action.id}>
              {action.label}
            </option>
          ))}
        </select>
        {selectedAction && <small>{selectedAction.description}</small>}
      </div>

      {paramKeys.length > 0 && (
        <div className="form-group">
          <label>Action Parameters</label>
          <div className="params-card">
            {paramKeys.map((param) => {
              const isMultiline = MULTILINE_PARAMS.has(param);
              return (
                <div key={param} className="param-field">
                  <label htmlFor={`param-${node.id}-${param}`}>
                    <code>{param}</code>
                  </label>
                  {isMultiline ? (
                    <textarea
                      id={`param-${node.id}-${param}`}
                      rows={2}
                      value={parameters[param] || ''}
                      onFocus={() => setFocusedParam(param)}
                      onChange={(e) => updateParameter(param, e.target.value)}
                      onBlur={onCommitHistory}
                      placeholder={`Enter ${param}...`}
                    />
                  ) : (
                    <input
                      id={`param-${node.id}-${param}`}
                      type="text"
                      value={parameters[param] || ''}
                      onFocus={() => setFocusedParam(param)}
                      onChange={(e) => updateParameter(param, e.target.value)}
                      onBlur={onCommitHistory}
                      placeholder={`Enter ${param}...`}
                    />
                  )}
                </div>
              );
            })}

            <div className="var-chips-wrap">
              <span className="var-chips-label">Insert variable:</span>
              <div className="var-chips-list">
                {TEMPLATE_VARIABLES.map((token) => (
                  <button
                    key={token}
                    type="button"
                    className="var-chip-btn"
                    onClick={() => insertVariable(token)}
                    title={`Insert ${token} into ${focusedParam || paramKeys[paramKeys.length - 1]}`}
                  >
                    {token}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EndNodeForm({
  node,
  onUpdate,
  onCommitHistory,
}: {
  node: WorkflowNode;
  onUpdate: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  onCommitHistory: () => void;
}) {
  const data = node.data as EndNodeData;
  const [endMessage, setEndMessage] = useState(data.endMessage);
  const [summaryFlag, setSummaryFlag] = useState(data.summaryFlag ?? false);

  return (
    <div className="node-form">
      <div className="form-group">
        <label htmlFor={`end-msg-${node.id}`}>Completion Message *</label>
        <input
          id={`end-msg-${node.id}`}
          type="text"
          value={endMessage}
          onChange={(e) => {
            const val = e.target.value;
            setEndMessage(val);
            onUpdate(node.id, { endMessage: val, label: val || 'End' });
          }}
          onBlur={onCommitHistory}
          placeholder="e.g., Onboarding Complete"
        />
      </div>

      <div className="form-group">
        <label className="toggle-card">
          <input
            type="checkbox"
            checked={summaryFlag}
            onChange={(e) => {
              const checked = e.target.checked;
              setSummaryFlag(checked);
              onUpdate(node.id, { summaryFlag: checked });
              onCommitHistory();
            }}
          />
          <div>
            <div className="toggle-title">Generate Summary Report</div>
            <div className="toggle-sub">
              Produces a downloadable execution summary when this end node is reached.
            </div>
          </div>
        </label>
      </div>
    </div>
  );
}
