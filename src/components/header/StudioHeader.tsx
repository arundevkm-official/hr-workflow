import { useState, useRef, useEffect } from 'react';
import {
  PanelLeft,
  Undo2,
  Redo2,
  LayoutGrid,
  Maximize2,
  Upload,
  Download,
  Trash2,
  Play,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Pencil,
  Workflow as WorkflowIcon,
  ChevronDown,
  Plus,
  Copy,
  Command,
  Check,
} from 'lucide-react';
import type { SavedWorkflowMeta } from '../../types/workflow.types';
import './StudioHeader.css';

interface StudioHeaderProps {
  activeWorkflowId: string;
  savedWorkflows: SavedWorkflowMeta[];
  workflowName: string;
  onRenameWorkflow: (name: string) => void;
  onSwitchWorkflow: (id: string) => void;
  onNewWorkflow: () => void;
  onDuplicateWorkflow: () => void;
  onDeleteSavedWorkflow: (id: string) => void;
  nodeCount: number;
  edgeCount: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onAutoLayout: () => void;
  onFitView: () => void;
  onOpenCommandPalette: () => void;
  onImport: () => void;
  onExport: () => void;
  onClear: () => void;
  onToggleSimulation: () => void;
  simulationOpen: boolean;
  errorCount: number;
  warningCount: number;
  onOpenIssues: () => void;
}

export default function StudioHeader({
  activeWorkflowId,
  savedWorkflows,
  workflowName,
  onRenameWorkflow,
  onSwitchWorkflow,
  onNewWorkflow,
  onDuplicateWorkflow,
  onDeleteSavedWorkflow,
  nodeCount,
  edgeCount,
  sidebarOpen,
  onToggleSidebar,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onAutoLayout,
  onFitView,
  onOpenCommandPalette,
  onImport,
  onExport,
  onClear,
  onToggleSimulation,
  simulationOpen,
  errorCount,
  warningCount,
  onOpenIssues,
}: StudioHeaderProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(workflowName);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftTitle(workflowName);
  }, [workflowName]);

  useEffect(() => {
    if (editingTitle) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingTitle]);

  useEffect(() => {
    if (!libraryOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (libraryRef.current && !libraryRef.current.contains(e.target as Node)) {
        setLibraryOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [libraryOpen]);

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameWorkflow(trimmed);
    } else {
      setDraftTitle(workflowName);
    }
    setEditingTitle(false);
  };

  const renderValidationBadge = () => {
    if (nodeCount === 0) {
      return (
        <span className="health-pill neutral" title="Add nodes to start designing">
          Empty Canvas
        </span>
      );
    }
    if (errorCount > 0) {
      return (
        <button
          type="button"
          className="health-pill error"
          onClick={onOpenIssues}
          title="Click to inspect validation issues"
        >
          <AlertCircle size={14} />
          <span className="tabular-nums">
            {errorCount} Error{errorCount !== 1 ? 's' : ''}
            {warningCount > 0 ? ` · ${warningCount} Warn` : ''}
          </span>
        </button>
      );
    }
    if (warningCount > 0) {
      return (
        <button
          type="button"
          className="health-pill warning"
          onClick={onOpenIssues}
          title="Click to inspect warnings"
        >
          <AlertTriangle size={14} />
          <span className="tabular-nums">
            {warningCount} Warning{warningCount !== 1 ? 's' : ''}
          </span>
        </button>
      );
    }
    return (
      <button
        type="button"
        className="health-pill valid"
        onClick={onOpenIssues}
        title="Workflow passes all structural checks"
      >
        <CheckCircle2 size={14} />
        <span>Valid</span>
      </button>
    );
  };

  return (
    <header className="studio-header">
      <div className="header-left">
        <button
          type="button"
          className={`icon-tool-btn ${sidebarOpen ? 'active-subtle' : ''}`}
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Collapse node palette' : 'Expand node palette'}
          aria-label="Toggle node sidebar"
        >
          <PanelLeft size={17} />
        </button>

        <div className="brand-mark" aria-hidden="true">
          <WorkflowIcon size={16} />
        </div>

        <div className="workflow-title-wrap">
          <div className="library-dropdown-wrap" ref={libraryRef}>
            <button
              type="button"
              className="library-trigger-btn"
              onClick={() => setLibraryOpen((o) => !o)}
              title="Switch or manage saved workflows"
              aria-label="Switch workflow"
            >
              <ChevronDown size={14} />
            </button>

            {libraryOpen && (
              <div className="library-popover" role="menu">
                <div className="library-header">
                  <span>Saved Workflows ({savedWorkflows.length})</span>
                </div>
                <div className="library-list">
                  {savedWorkflows.map((wf) => {
                    const isActive = wf.id === activeWorkflowId;
                    return (
                      <div
                        key={wf.id}
                        className={`library-item ${isActive ? 'active' : ''}`}
                      >
                        <button
                          type="button"
                          className="library-item-select"
                          onClick={() => {
                            onSwitchWorkflow(wf.id);
                            setLibraryOpen(false);
                          }}
                        >
                          <div className="library-item-name">
                            {isActive && <Check size={12} color="var(--brand-primary)" />}
                            <span>{wf.name}</span>
                          </div>
                          <span className="library-item-meta tabular-nums">
                            {wf.nodeCount} nodes · {wf.edgeCount} edges
                          </span>
                        </button>
                        {savedWorkflows.length > 1 && (
                          <button
                            type="button"
                            className="library-item-delete"
                            title="Delete workflow draft"
                            aria-label={`Delete ${wf.name}`}
                            onClick={() => onDeleteSavedWorkflow(wf.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="library-actions">
                  <button
                    type="button"
                    className="library-action-btn"
                    onClick={() => {
                      onNewWorkflow();
                      setLibraryOpen(false);
                    }}
                  >
                    <Plus size={13} />
                    New Blank
                  </button>
                  <button
                    type="button"
                    className="library-action-btn"
                    onClick={() => {
                      onDuplicateWorkflow();
                      setLibraryOpen(false);
                    }}
                  >
                    <Copy size={13} />
                    Duplicate
                  </button>
                </div>
              </div>
            )}
          </div>

          {editingTitle ? (
            <input
              ref={inputRef}
              type="text"
              className="workflow-title-input"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setDraftTitle(workflowName);
                  setEditingTitle(false);
                }
              }}
              aria-label="Workflow name"
              maxLength={80}
            />
          ) : (
            <button
              type="button"
              className="workflow-title-btn"
              onClick={() => setEditingTitle(true)}
              title="Click to rename workflow"
            >
              <span className="workflow-title-text">{workflowName}</span>
              <Pencil size={12} className="title-edit-icon" />
            </button>
          )}
          <span className="workflow-counts tabular-nums">
            {nodeCount} node{nodeCount !== 1 ? 's' : ''} · {edgeCount} edge{edgeCount !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      <div className="header-center">
        <div className="tool-group" role="group" aria-label="Canvas history and layout">
          <button
            type="button"
            className="icon-tool-btn"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd + Z)"
            aria-label="Undo"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="icon-tool-btn"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd + Shift + Z)"
            aria-label="Redo"
          >
            <Redo2 size={16} />
          </button>
          <div className="tool-divider" />
          <button
            type="button"
            className="icon-tool-btn with-label"
            onClick={onAutoLayout}
            disabled={nodeCount === 0}
            title="Auto-arrange workflow layout"
          >
            <LayoutGrid size={15} />
            <span className="btn-label">Auto Layout</span>
          </button>
          <button
            type="button"
            className="icon-tool-btn"
            onClick={onFitView}
            disabled={nodeCount === 0}
            title="Fit workflow to viewport"
            aria-label="Fit view"
          >
            <Maximize2 size={15} />
          </button>
          <div className="tool-divider" />
          <button
            type="button"
            className="icon-tool-btn with-label"
            onClick={onOpenCommandPalette}
            title="Quick Command Palette (Ctrl/Cmd + K)"
            aria-label="Command palette"
          >
            <Command size={14} />
            <span className="btn-label">K</span>
          </button>
        </div>

        {renderValidationBadge()}
      </div>

      <div className="header-right">
        <button type="button" className="header-btn" onClick={onImport} title="Import workflow JSON">
          <Upload size={15} />
          <span className="btn-label">Import</span>
        </button>

        <button
          type="button"
          className="header-btn"
          onClick={onExport}
          disabled={nodeCount === 0}
          title="Export workflow as JSON (Ctrl/Cmd + S)"
        >
          <Download size={15} />
          <span className="btn-label">Export</span>
        </button>

        <button
          type="button"
          className="header-btn danger-ghost"
          onClick={onClear}
          disabled={nodeCount === 0}
          title="Clear canvas"
          aria-label="Clear workflow"
        >
          <Trash2 size={15} />
        </button>

        <button
          type="button"
          className={`header-btn primary-cta ${simulationOpen ? 'is-active' : ''}`}
          onClick={onToggleSimulation}
          title="Open Simulation Studio"
        >
          <Play size={14} fill="currentColor" />
          <span>Test Workflow</span>
        </button>
      </div>
    </header>
  );
}
