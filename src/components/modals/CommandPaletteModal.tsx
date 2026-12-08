import { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  PlayCircle,
  CheckSquare,
  UserCheck,
  Zap,
  StopCircle,
  LayoutGrid,
  Play,
  Download,
  Undo2,
  Redo2,
  Maximize2,
  CornerDownLeft,
  ArrowRight,
  Layers,
} from 'lucide-react';
import type { NodeType, WorkflowNode } from '../../types/workflow.types';
import { workflowTemplates } from '../../data/workflowTemplates';
import './CommandPaletteModal.css';

interface CommandPaletteModalProps {
  nodes: WorkflowNode[];
  canUndo: boolean;
  canRedo: boolean;
  onAddNode: (type: NodeType) => void;
  onFocusNode: (nodeId: string) => void;
  onLoadTemplate: (templateId: string) => void;
  onAutoLayout: () => void;
  onFitView: () => void;
  onRunSimulation: () => void;
  onExport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClose: () => void;
}

interface PaletteEntry {
  id: string;
  group: 'Insert Node' | 'Canvas Nodes' | 'Actions' | 'Blueprints';
  label: string;
  hint?: string;
  icon: React.ReactNode;
  disabled?: boolean;
  run: () => void;
}

export default function CommandPaletteModal({
  nodes,
  canUndo,
  canRedo,
  onAddNode,
  onFocusNode,
  onLoadTemplate,
  onAutoLayout,
  onFitView,
  onRunSimulation,
  onExport,
  onUndo,
  onRedo,
  onClose,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const entries = useMemo<PaletteEntry[]>(() => {
    const insertItems: PaletteEntry[] = [
      {
        id: 'add-start',
        group: 'Insert Node',
        label: 'Add Start Trigger',
        hint: 'Entry point',
        icon: <PlayCircle size={15} color="var(--node-start)" />,
        run: () => onAddNode('start'),
      },
      {
        id: 'add-task',
        group: 'Insert Node',
        label: 'Add Human Task',
        hint: 'Manual step',
        icon: <CheckSquare size={15} color="var(--node-task)" />,
        run: () => onAddNode('task'),
      },
      {
        id: 'add-approval',
        group: 'Insert Node',
        label: 'Add Approval Gate',
        hint: 'Approve / Reject branching',
        icon: <UserCheck size={15} color="var(--node-approval)" />,
        run: () => onAddNode('approval'),
      },
      {
        id: 'add-automated',
        group: 'Insert Node',
        label: 'Add Automation',
        hint: 'Email, Slack, HRMS, IT',
        icon: <Zap size={15} color="var(--node-automated)" />,
        run: () => onAddNode('automated'),
      },
      {
        id: 'add-end',
        group: 'Insert Node',
        label: 'Add End Outcome',
        hint: 'Completion & summary',
        icon: <StopCircle size={15} color="var(--node-end)" />,
        run: () => onAddNode('end'),
      },
    ];

    const actionItems: PaletteEntry[] = [
      {
        id: 'act-sim',
        group: 'Actions',
        label: 'Open Simulation Studio',
        hint: 'Test & trace execution',
        icon: <Play size={15} color="var(--status-success)" />,
        run: onRunSimulation,
      },
      {
        id: 'act-layout',
        group: 'Actions',
        label: 'Auto-Layout Workflow',
        hint: 'Arrange nodes neatly',
        icon: <LayoutGrid size={15} />,
        disabled: nodes.length === 0,
        run: onAutoLayout,
      },
      {
        id: 'act-fit',
        group: 'Actions',
        label: 'Fit View to Canvas',
        icon: <Maximize2 size={15} />,
        disabled: nodes.length === 0,
        run: onFitView,
      },
      {
        id: 'act-export',
        group: 'Actions',
        label: 'Export Workflow JSON',
        hint: 'Cmd/Ctrl + S',
        icon: <Download size={15} />,
        disabled: nodes.length === 0,
        run: onExport,
      },
      {
        id: 'act-undo',
        group: 'Actions',
        label: 'Undo Last Change',
        hint: 'Cmd/Ctrl + Z',
        icon: <Undo2 size={15} />,
        disabled: !canUndo,
        run: onUndo,
      },
      {
        id: 'act-redo',
        group: 'Actions',
        label: 'Redo Change',
        hint: 'Cmd/Ctrl + Shift + Z',
        icon: <Redo2 size={15} />,
        disabled: !canRedo,
        run: onRedo,
      },
    ];

    const nodeItems: PaletteEntry[] = nodes.map((node) => ({
      id: `jump-${node.id}`,
      group: 'Canvas Nodes',
      label: node.data.label || node.id,
      hint: node.data.type.toUpperCase(),
      icon: <ArrowRight size={14} />,
      run: () => onFocusNode(node.id),
    }));

    const templateItems: PaletteEntry[] = workflowTemplates.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      group: 'Blueprints',
      label: `Load ${tpl.name}`,
      hint: `${tpl.nodes.length} steps`,
      icon: <Layers size={15} color="var(--brand-primary)" />,
      run: () => onLoadTemplate(tpl.id),
    }));

    const all = [...insertItems, ...actionItems, ...nodeItems, ...templateItems].filter(
      (item) => !item.disabled
    );

    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q))
    );
  }, [
    nodes,
    canUndo,
    canRedo,
    query,
    onAddNode,
    onFocusNode,
    onLoadTemplate,
    onAutoLayout,
    onFitView,
    onRunSimulation,
    onExport,
    onUndo,
    onRedo,
  ]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, entries.length - 1));

  const executeEntry = (entry?: PaletteEntry) => {
    if (!entry) return;
    onClose();
    entry.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeEntry(entries[clampedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="command-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <div className="command-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="command-input-row">
          <Search size={16} className="command-search-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, node type, or canvas step..."
            aria-label="Command palette search"
          />
          <kbd className="command-esc">Esc</kbd>
        </div>

        <div className="command-results">
          {entries.length === 0 ? (
            <div className="command-empty">No matching commands or nodes</div>
          ) : (
            entries.map((entry, idx) => (
              <button
                type="button"
                key={entry.id}
                className={`command-item ${idx === clampedIndex ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => executeEntry(entry)}
              >
                <span className="command-item-icon">{entry.icon}</span>
                <span className="command-item-label">{entry.label}</span>
                <span className="command-item-group">{entry.hint || entry.group}</span>
                {idx === clampedIndex && <CornerDownLeft size={13} className="command-enter" />}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
