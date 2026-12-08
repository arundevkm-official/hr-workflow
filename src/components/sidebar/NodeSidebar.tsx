import { useState, useMemo } from 'react';
import type { NodeType, WorkflowNode } from '../../types/workflow.types';
import {
  PlayCircle,
  CheckSquare,
  UserCheck,
  Zap,
  StopCircle,
  Sparkles,
  Layers,
  Search,
  Plus,
  GripVertical,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { nodeTemplates } from '../../data/nodeTemplates';
import { workflowTemplates } from '../../data/workflowTemplates';
import './NodeSidebar.css';

interface NodeSidebarProps {
  isOpen: boolean;
  onAddNode: (type: NodeType) => void;
  onAddTemplate?: (template: WorkflowNode) => void;
  onLoadWorkflow?: (templateId: string) => void;
}

type SidebarTab = 'nodes' | 'snippets' | 'workflows';

const NODE_META: Record<
  NodeType,
  { color: string; softBg: string; border: string; icon: LucideIcon; label: string; description: string }
> = {
  start: {
    color: 'var(--node-start)',
    softBg: 'var(--node-start-soft)',
    border: 'var(--node-start-border)',
    icon: PlayCircle,
    label: 'Start Trigger',
    description: 'Entry event and initial metadata',
  },
  task: {
    color: 'var(--node-task)',
    softBg: 'var(--node-task-soft)',
    border: 'var(--node-task-border)',
    icon: CheckSquare,
    label: 'Human Task',
    description: 'Manual step with assignee & due date',
  },
  approval: {
    color: 'var(--node-approval)',
    softBg: 'var(--node-approval-soft)',
    border: 'var(--node-approval-border)',
    icon: UserCheck,
    label: 'Approval Gate',
    description: 'Role sign-off & auto-approve rule',
  },
  automated: {
    color: 'var(--node-automated)',
    softBg: 'var(--node-automated-soft)',
    border: 'var(--node-automated-border)',
    icon: Zap,
    label: 'Automation',
    description: 'HRMS, email, Slack, or IT action',
  },
  end: {
    color: 'var(--node-end)',
    softBg: 'var(--node-end-soft)',
    border: 'var(--node-end-border)',
    icon: StopCircle,
    label: 'End Outcome',
    description: 'Completion status & summary report',
  },
};

const BASIC_NODE_ORDER: NodeType[] = ['start', 'task', 'approval', 'automated', 'end'];

export default function NodeSidebar({
  isOpen,
  onAddNode,
  onAddTemplate,
  onLoadWorkflow,
}: NodeSidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>('nodes');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredBasicNodes = useMemo(() => {
    if (!normalizedQuery) return BASIC_NODE_ORDER;
    return BASIC_NODE_ORDER.filter((type) => {
      const meta = NODE_META[type];
      return (
        meta.label.toLowerCase().includes(normalizedQuery) ||
        meta.description.toLowerCase().includes(normalizedQuery) ||
        type.includes(normalizedQuery)
      );
    });
  }, [normalizedQuery]);

  const getSnippetSubtitle = (t: WorkflowNode): string =>
    t.data.type === 'end' ? t.data.endMessage : t.data.title;

  const filteredSnippets = useMemo(() => {
    if (!normalizedQuery) return nodeTemplates;
    return nodeTemplates.filter((t) => {
      const subtitle = getSnippetSubtitle(t);
      return (
        t.data.label.toLowerCase().includes(normalizedQuery) ||
        subtitle.toLowerCase().includes(normalizedQuery) ||
        t.data.type.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery]);

  const filteredWorkflows = useMemo(() => {
    if (!normalizedQuery) return workflowTemplates;
    return workflowTemplates.filter(
      (w) =>
        w.name.toLowerCase().includes(normalizedQuery) ||
        w.description.toLowerCase().includes(normalizedQuery) ||
        w.category.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  if (!isOpen) return null;

  return (
    <aside className="node-sidebar" aria-label="Workflow building blocks">
      <div className="sidebar-search-wrap">
        <div className="sidebar-search-box">
          <Search size={14} className="search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter blocks & templates..."
            aria-label="Filter blocks and templates"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="sidebar-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'nodes'}
          className={`tab-btn ${activeTab === 'nodes' ? 'active' : ''}`}
          onClick={() => setActiveTab('nodes')}
        >
          Nodes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'snippets'}
          className={`tab-btn ${activeTab === 'snippets' ? 'active' : ''}`}
          onClick={() => setActiveTab('snippets')}
        >
          <Sparkles size={12} />
          Snippets
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'workflows'}
          className={`tab-btn ${activeTab === 'workflows' ? 'active' : ''}`}
          onClick={() => setActiveTab('workflows')}
        >
          <Layers size={12} />
          Templates
        </button>
      </div>

      <div className="node-list">
        {activeTab === 'nodes' && (
          <>
            {filteredBasicNodes.map((type) => {
              const meta = NODE_META[type];
              const Icon = meta.icon;
              return (
                <div
                  key={type}
                  className="palette-card"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/reactflow', type);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onClick={() => onAddNode(type)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onAddNode(type);
                    }
                  }}
                >
                  <div
                    className="palette-icon"
                    style={{
                      color: meta.color,
                      background: meta.softBg,
                      borderColor: meta.border,
                    }}
                  >
                    <Icon size={17} />
                  </div>
                  <div className="palette-info">
                    <div className="palette-title">{meta.label}</div>
                    <div className="palette-desc">{meta.description}</div>
                  </div>
                  <div className="palette-action" aria-hidden="true">
                    <Plus size={14} />
                  </div>
                </div>
              );
            })}
            {filteredBasicNodes.length === 0 && (
              <div className="palette-empty">No matching node types</div>
            )}
          </>
        )}

        {activeTab === 'snippets' && (
          <>
            {filteredSnippets.map((template) => {
              const meta = NODE_META[template.data.type];
              const Icon = meta.icon;
              const subtitle = getSnippetSubtitle(template);
              return (
                <div
                  key={template.id}
                  className="palette-card snippet"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/reactflow', 'template');
                    e.dataTransfer.setData('templateId', template.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onClick={() => onAddTemplate?.(template)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onAddTemplate?.(template);
                    }
                  }}
                >
                  <div
                    className="palette-icon"
                    style={{
                      color: meta.color,
                      background: meta.softBg,
                      borderColor: meta.border,
                    }}
                  >
                    <Icon size={17} />
                  </div>
                  <div className="palette-info">
                    <div className="palette-title-row">
                      <span className="palette-title">{template.data.label}</span>
                    </div>
                    <div className="palette-desc">{subtitle}</div>
                  </div>
                  <div className="palette-action" aria-hidden="true">
                    <GripVertical size={14} />
                  </div>
                </div>
              );
            })}
            {filteredSnippets.length === 0 && (
              <div className="palette-empty">No matching snippets</div>
            )}
          </>
        )}

        {activeTab === 'workflows' && (
          <>
            {filteredWorkflows.map((workflow) => (
              <div
                key={workflow.id}
                className="blueprint-card"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/reactflow', 'workflow');
                  e.dataTransfer.setData('workflowId', workflow.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onClick={() => onLoadWorkflow?.(workflow.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onLoadWorkflow?.(workflow.id);
                  }
                }}
              >
                <div className="blueprint-top">
                  <span className="blueprint-emoji" aria-hidden="true">
                    {workflow.icon}
                  </span>
                  <div className="blueprint-head">
                    <span className="blueprint-category">{workflow.category}</span>
                    <div className="blueprint-name">{workflow.name}</div>
                  </div>
                </div>
                <p className="blueprint-desc">{workflow.description}</p>
                <div className="blueprint-footer">
                  <span className="blueprint-stats tabular-nums">
                    {workflow.nodes.length} steps · {workflow.edges.length} links
                  </span>
                  <span className="blueprint-cta">Use template</span>
                </div>
              </div>
            ))}
            {filteredWorkflows.length === 0 && (
              <div className="palette-empty">No matching workflow templates</div>
            )}
          </>
        )}
      </div>

      <div className="sidebar-footer">
        Drag onto canvas or click to add · <kbd>Del</kbd> removes selected
      </div>
    </aside>
  );
}
