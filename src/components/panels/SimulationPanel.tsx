import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import type { SimulationResult } from '../../types/api.types';
import type {
  WorkflowNode,
  WorkflowEdge,
  SimulationMode,
  NodeSimulationStatus,
  ApprovalDecisionOverride,
} from '../../types/workflow.types';
import { workflowApi } from '../../api/workflowApi';
import { validateWorkflow } from '../../utils/workflowValidation';
import {
  Play,
  Pause,
  SkipForward,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  FileText,
  Download,
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import './SimulationPanel.css';

interface SimulationPanelProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  onSimulationStateChange: (statusMap: Record<string, NodeSimulationStatus>, running: boolean) => void;
  onFocusNode: (nodeId: string) => void;
  onOpenIssues: () => void;
}

export default function SimulationPanel({
  nodes,
  edges,
  onSimulationStateChange,
  onFocusNode,
  onOpenIssues,
}: SimulationPanelProps) {
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.5 | 1 | 2>(1);

  const [mode, setMode] = useState<SimulationMode>('happy_path');
  const [requestAmountInput, setRequestAmountInput] = useState('350');
  const [showContext, setShowContext] = useState(false);
  const [contextFields, setContextFields] = useState({
    employee_name: 'Alex Rivera',
    employee_email: 'alex.rivera@company.com',
    employee_id: 'EMP-1042',
    department: 'Engineering',
  });
  const [approvalOverrides, setApprovalOverrides] = useState<
    Record<string, ApprovalDecisionOverride>
  >({});

  const [validationBlockedCount, setValidationBlockedCount] = useState(0);
  const [copiedReport, setCopiedReport] = useState(false);
  const playbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const approvalNodes = useMemo(
    () => nodes.filter((n) => n.data.type === 'approval'),
    [nodes]
  );

  const hasThresholdApproval = approvalNodes.some(
    (n) => (n.data.type === 'approval' ? (n.data.autoApproveThreshold ?? 0) > 0 : false)
  );

  const syncCanvasHighlights = useCallback(
    (simResult: SimulationResult | null, stepCount: number, playing: boolean) => {
      if (!simResult) {
        onSimulationStateChange({}, false);
        return;
      }
      const statusMap: Record<string, NodeSimulationStatus> = {};
      nodes.forEach((n) => {
        statusMap[n.id] = 'pending';
      });
      for (let i = 0; i < stepCount && i < simResult.steps.length; i++) {
        const s = simResult.steps[i];
        const isLatestActive = playing && i === stepCount - 1 && stepCount < simResult.steps.length;
        statusMap[s.nodeId] =
          s.status === 'failed' ? 'failed' : isLatestActive ? 'executing' : 'completed';
      }
      onSimulationStateChange(statusMap, playing && stepCount < simResult.steps.length);
    },
    [nodes, onSimulationStateChange]
  );

  useEffect(() => {
    if (playbackTimerRef.current) {
      clearTimeout(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
    if (!result || !isPlaying) return;
    if (visibleSteps >= result.steps.length) {
      setIsPlaying(false);
      syncCanvasHighlights(result, result.steps.length, false);
      return;
    }

    const delayMs = Math.round(420 / speedMultiplier);
    playbackTimerRef.current = setTimeout(() => {
      const nextCount = visibleSteps + 1;
      setVisibleSteps(nextCount);
      syncCanvasHighlights(result, nextCount, nextCount < result.steps.length);
    }, delayMs);

    return () => {
      if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);
    };
  }, [result, isPlaying, visibleSteps, speedMultiplier, syncCanvasHighlights]);

  const resetHighlights = useCallback(() => {
    if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);
    setIsPlaying(false);
    setResult(null);
    setVisibleSteps(0);
    setValidationBlockedCount(0);
    onSimulationStateChange({}, false);
  }, [onSimulationStateChange]);

  const runSimulation = useCallback(async () => {
    if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);

    const validation = validateWorkflow(nodes, edges);
    const errorCount = validation.errors.filter((e) => e.severity === 'error').length;

    if (!validation.isValid) {
      setValidationBlockedCount(errorCount);
      setResult(null);
      return;
    }

    setValidationBlockedCount(0);
    setLoading(true);
    setResult(null);
    setVisibleSteps(0);
    setIsPlaying(false);

    const pendingMap: Record<string, NodeSimulationStatus> = {};
    nodes.forEach((n) => {
      pendingMap[n.id] = 'pending';
    });
    onSimulationStateChange(pendingMap, true);

    try {
      const parsedAmount =
        requestAmountInput.trim() !== '' && !Number.isNaN(Number(requestAmountInput))
          ? Number(requestAmountInput)
          : undefined;

      const simulationResult = await workflowApi.simulateWorkflow({
        workflow: { nodes, edges },
        options: {
          mode,
          requestAmount: parsedAmount,
          context: contextFields,
          approvalDecisions: approvalOverrides,
        },
      });

      setResult(simulationResult);
      if (simulationResult.steps.length > 0) {
        setVisibleSteps(1);
        setIsPlaying(simulationResult.steps.length > 1);
        syncCanvasHighlights(
          simulationResult,
          1,
          simulationResult.steps.length > 1
        );
      } else {
        onSimulationStateChange({}, false);
      }
    } catch {
      onSimulationStateChange({}, false);
    } finally {
      setLoading(false);
    }
  }, [
    nodes,
    edges,
    requestAmountInput,
    mode,
    contextFields,
    approvalOverrides,
    onSimulationStateChange,
    syncCanvasHighlights,
  ]);

  const handleStepForward = () => {
    if (!result) return;
    setIsPlaying(false);
    const next = Math.min(visibleSteps + 1, result.steps.length);
    setVisibleSteps(next);
    syncCanvasHighlights(result, next, false);
  };

  const handleCopyReport = async () => {
    if (!result?.summaryReport) return;
    try {
      await navigator.clipboard.writeText(result.summaryReport);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="simulation-wrap">
      <div className="sim-config-card">
        <div className="sim-field">
          <label>Scenario Mode</label>
          <div className="mode-pills" role="group" aria-label="Simulation scenario mode">
            <button
              type="button"
              className={`mode-pill ${mode === 'happy_path' ? 'active' : ''}`}
              onClick={() => setMode('happy_path')}
            >
              Happy Path
            </button>
            <button
              type="button"
              className={`mode-pill ${mode === 'approval_timeout' ? 'active' : ''}`}
              onClick={() => setMode('approval_timeout')}
            >
              Timeout Test
            </button>
            <button
              type="button"
              className={`mode-pill ${mode === 'realistic' ? 'active' : ''}`}
              onClick={() => setMode('realistic')}
            >
              Realistic
            </button>
          </div>
        </div>

        {hasThresholdApproval && (
          <div className="sim-field">
            <label htmlFor="sim-amount">Test Request Amount ($)</label>
            <input
              id="sim-amount"
              type="number"
              min="0"
              value={requestAmountInput}
              onChange={(e) => setRequestAmountInput(e.target.value)}
              placeholder="e.g., 350"
            />
            <small>Evaluated against approval auto-approve thresholds.</small>
          </div>
        )}

        <button
          type="button"
          className="sim-accordion-btn"
          onClick={() => setShowContext((s) => !s)}
        >
          {showContext ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>Test Payload & Gate Overrides</span>
        </button>

        {showContext && (
          <div className="sim-context-drawer">
            <div className="sim-context-grid">
              <div className="sim-field">
                <label htmlFor="ctx-name">Employee Name</label>
                <input
                  id="ctx-name"
                  type="text"
                  value={contextFields.employee_name}
                  onChange={(e) =>
                    setContextFields((c) => ({ ...c, employee_name: e.target.value }))
                  }
                />
              </div>
              <div className="sim-field">
                <label htmlFor="ctx-email">Employee Email</label>
                <input
                  id="ctx-email"
                  type="text"
                  value={contextFields.employee_email}
                  onChange={(e) =>
                    setContextFields((c) => ({ ...c, employee_email: e.target.value }))
                  }
                />
              </div>
              <div className="sim-field">
                <label htmlFor="ctx-id">Employee ID</label>
                <input
                  id="ctx-id"
                  type="text"
                  value={contextFields.employee_id}
                  onChange={(e) =>
                    setContextFields((c) => ({ ...c, employee_id: e.target.value }))
                  }
                />
              </div>
              <div className="sim-field">
                <label htmlFor="ctx-dept">Department</label>
                <input
                  id="ctx-dept"
                  type="text"
                  value={contextFields.department}
                  onChange={(e) =>
                    setContextFields((c) => ({ ...c, department: e.target.value }))
                  }
                />
              </div>
            </div>

            {approvalNodes.length > 0 && (
              <div className="sim-overrides">
                <div className="sim-overrides-title">Approval Gate Overrides</div>
                {approvalNodes.map((node) => (
                  <div key={node.id} className="sim-override-row">
                    <span>{node.data.label}</span>
                    <select
                      value={approvalOverrides[node.id] ?? 'auto'}
                      onChange={(e) =>
                        setApprovalOverrides((prev) => ({
                          ...prev,
                          [node.id]: e.target.value as ApprovalDecisionOverride,
                        }))
                      }
                      aria-label={`Override for ${node.data.label}`}
                    >
                      <option value="auto">Auto (Scenario)</option>
                      <option value="approved">Force Approve</option>
                      <option value="rejected">Force Reject</option>
                      <option value="timeout">Force Timeout</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="sim-actions-row">
          <button
            type="button"
            onClick={runSimulation}
            disabled={loading || nodes.length === 0}
            className="sim-run-btn"
          >
            <Play size={14} fill="currentColor" />
            {loading ? 'Simulating...' : result ? 'Re-run' : 'Run Simulation'}
          </button>

          {result && (
            <>
              <button
                type="button"
                className="sim-reset-btn"
                onClick={() => {
                  if (visibleSteps >= result.steps.length) {
                    setVisibleSteps(1);
                    setIsPlaying(result.steps.length > 1);
                    syncCanvasHighlights(result, 1, result.steps.length > 1);
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                title={isPlaying ? 'Pause playback' : 'Play / Resume'}
                aria-label={isPlaying ? 'Pause playback' : 'Resume playback'}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button
                type="button"
                className="sim-reset-btn"
                onClick={handleStepForward}
                disabled={visibleSteps >= result.steps.length}
                title="Step forward"
                aria-label="Step forward"
              >
                <SkipForward size={14} />
              </button>
              <button
                type="button"
                className="sim-speed-btn tabular-nums"
                onClick={() =>
                  setSpeedMultiplier((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))
                }
                title="Playback speed"
              >
                {speedMultiplier}x
              </button>
              <button
                type="button"
                onClick={resetHighlights}
                className="sim-reset-btn"
                title="Clear simulation highlights"
                aria-label="Reset simulation"
              >
                <RotateCcw size={14} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="sim-scroll">
        {validationBlockedCount > 0 && (
          <div className="sim-blocked-box">
            <AlertCircle size={18} />
            <div className="sim-blocked-body">
              <div className="sim-blocked-title">
                Fix {validationBlockedCount} validation error{validationBlockedCount !== 1 ? 's' : ''} first
              </div>
              <p>Workflows must pass structural checks before running a simulation.</p>
              <button type="button" className="sim-fix-link" onClick={onOpenIssues}>
                Inspect Issues &rarr;
              </button>
            </div>
          </div>
        )}

        {result && (
          <div className="simulation-results">
            <div className={`result-status ${result.status}`}>
              {result.status === 'success' && <CheckCircle2 size={18} />}
              {result.status === 'failed' && <XCircle size={18} />}
              {result.status === 'partial' && <AlertCircle size={18} />}
              <div>
                <div className="status-title">{result.summary}</div>
                <div className="status-meta tabular-nums">
                  Step {Math.min(visibleSteps, result.steps.length)} of {result.steps.length} ·{' '}
                  {result.executionTime}ms
                </div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="error-list">
                {result.errors.map((error, index) => (
                  <div key={index} className="error-item">
                    <AlertCircle size={14} />
                    <span>{error}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="steps-timeline">
              <div className="section-heading">Execution Trace</div>
              {result.steps.map((step, index) => (
                <button
                  type="button"
                  key={`${step.nodeId}-${step.stepNumber}`}
                  className={`step-item ${step.status} ${index < visibleSteps ? 'visible' : ''}`}
                  onClick={() => onFocusNode(step.nodeId)}
                  title="Click to focus node on canvas"
                >
                  <div className="step-indicator">
                    {step.status === 'completed' && <CheckCircle2 size={15} />}
                    {step.status === 'failed' && <XCircle size={15} />}
                    {step.status === 'executing' && <Clock size={15} />}
                    <span className="step-number tabular-nums">#{step.stepNumber}</span>
                  </div>

                  <div className="step-content">
                    <div className="step-header">
                      <span className="step-type">{step.nodeType}</span>
                      <span className="step-title">{step.nodeTitle}</span>
                      {step.branchTaken && (
                        <span className={`step-branch-tag ${step.branchTaken}`}>
                          {step.branchTaken}
                        </span>
                      )}
                    </div>
                    <div className="step-details">{step.details}</div>
                    {step.resolvedPayload && (
                      <div className="step-payload">
                        {Object.entries(step.resolvedPayload).map(([k, v]) => (
                          <div key={k} className="payload-row">
                            <code>{k}:</code> <span>{v}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {step.error && <div className="step-error">{step.error}</div>}
                  </div>
                </button>
              ))}
            </div>

            {result.summaryReport && (
              <div className="summary-report">
                <div className="summary-report-header">
                  <h4>
                    <FileText size={14} />
                    Summary Report
                  </h4>
                  <div className="report-actions">
                    <button
                      type="button"
                      className="report-btn"
                      onClick={handleCopyReport}
                      title="Copy report"
                    >
                      {copiedReport ? <Check size={13} /> : <Copy size={13} />}
                      {copiedReport ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      className="report-btn primary"
                      onClick={() => {
                        const blob = new Blob([result.summaryReport!], { type: 'text/plain' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `workflow-summary-${Date.now()}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      title="Download report"
                    >
                      <Download size={13} />
                      .txt
                    </button>
                  </div>
                </div>
                <pre className="report-content">{result.summaryReport}</pre>
              </div>
            )}
          </div>
        )}

        {!result && !loading && validationBlockedCount === 0 && (
          <div className="sim-empty-state">
            <Play size={30} strokeWidth={1.5} />
            <h4>Ready to simulate</h4>
            <p>
              Run a step-by-step dry run to test conditional approval routing, variable
              interpolation, and summary output.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
