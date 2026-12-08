import type {
  AutomationAction,
  SimulationRequest,
  SimulationResult,
  SimulationStep,
} from '../types/api.types';
import { mockAutomations } from './mockData';
import type {
  WorkflowNode,
  WorkflowEdge,
  TaskNodeData,
  ApprovalNodeData,
  AutomatedNodeData,
  EndNodeData,
} from '../types/workflow.types';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const DEFAULT_CONTEXT: Record<string, string> = {
  employee_name: 'Alex Rivera',
  employee_email: 'alex.rivera@company.com',
  candidate_email: 'alex.rivera@company.com',
  employee_id: 'EMP-1042',
  department: 'Engineering',
  start_date: '2026-12-15',
  end_date: '2026-12-22',
};

function interpolateTemplate(raw: string, context: Record<string, string>): string {
  return raw.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key) => {
    const val = context[key];
    return val !== undefined && val !== '' ? val : match;
  });
}

function getEdgeBranchCondition(edge: WorkflowEdge): 'approved' | 'rejected' | 'always' {
  if (edge.data?.condition === 'rejected' || edge.sourceHandle === 'rejected') {
    return 'rejected';
  }
  if (edge.data?.condition === 'approved' || edge.sourceHandle === 'approved') {
    return 'approved';
  }
  return 'always';
}

export const workflowApi = {
  /**
   * Get all available automation actions
   */
  getAutomations: async (): Promise<AutomationAction[]> => {
    await delay(300);
    return mockAutomations;
  },

  /**
   * Simulate workflow execution with conditional routing, context variable interpolation,
   * and per-approval gate overrides.
   */
  simulateWorkflow: async (request: SimulationRequest): Promise<SimulationResult> => {
    await delay(350);

    const { nodes, edges } = request.workflow;
    const mode = request.options?.mode ?? 'happy_path';
    const requestAmount = request.options?.requestAmount;
    const context = { ...DEFAULT_CONTEXT, ...(request.options?.context ?? {}) };
    const approvalDecisions = request.options?.approvalDecisions ?? {};

    const steps: SimulationStep[] = [];
    const errors: string[] = [];
    const startTime = Date.now();

    const startNode = nodes.find((n: WorkflowNode) => n.data.type === 'start');

    if (!startNode) {
      errors.push('No start node found in workflow');
      return {
        workflowId: 'sim-' + Date.now(),
        status: 'failed',
        steps: [],
        errors,
        executionTime: Date.now() - startTime,
        summary: 'Workflow validation failed: No start node found',
      };
    }

    const visited = new Set<string>();
    const queue: string[] = [startNode.id];
    let stepNumber = 1;
    let simulatedTimeoutTriggered = false;

    while (queue.length > 0) {
      const currentNodeId = queue.shift()!;
      if (visited.has(currentNodeId)) continue;

      visited.add(currentNodeId);
      const currentNode = nodes.find((n: WorkflowNode) => n.id === currentNodeId);
      if (!currentNode) continue;

      const currentStepNum = stepNumber++;
      const step: SimulationStep = {
        stepNumber: currentStepNum,
        nodeId: currentNode.id,
        nodeType: currentNode.data.type,
        nodeTitle:
          currentNode.data.label ||
          (currentNode.data as { title?: string }).title ||
          'Untitled',
        status: 'completed',
        timestamp: new Date(Date.now() + currentStepNum * 1000).toISOString(),
        details: generateStepDetails(currentNode, requestAmount, context),
      };

      if (currentNode.data.type === 'automated') {
        const autoData = currentNode.data as AutomatedNodeData;
        if (autoData.parameters && Object.keys(autoData.parameters).length > 0) {
          const resolved: Record<string, string> = {};
          Object.entries(autoData.parameters).forEach(([k, v]) => {
            resolved[k] = interpolateTemplate(v, context);
          });
          step.resolvedPayload = resolved;
        }
      }

      let branchFilter: 'approved' | 'rejected' | null = null;

      if (currentNode.data.type === 'approval') {
        const approvalData = currentNode.data as ApprovalNodeData;
        const override = approvalDecisions[currentNode.id] ?? 'auto';
        const threshold = approvalData.autoApproveThreshold ?? 0;
        const isAutoApproved =
          override === 'auto' &&
          requestAmount !== undefined &&
          threshold > 0 &&
          requestAmount <= threshold;

        let outcome: 'approved' | 'rejected' | 'timeout' = 'approved';

        if (override === 'rejected') {
          outcome = 'rejected';
        } else if (override === 'timeout') {
          outcome = 'timeout';
        } else if (override === 'approved' || isAutoApproved) {
          outcome = 'approved';
        } else if (mode === 'approval_timeout' && !simulatedTimeoutTriggered) {
          outcome = 'timeout';
          simulatedTimeoutTriggered = true;
        } else if (mode === 'realistic' && Math.random() < 0.15) {
          outcome = 'timeout';
        }

        if (outcome === 'timeout') {
          step.status = 'failed';
          step.error = `Approval timeout — no response from ${approvalData.approverRole}`;
          errors.push(`Step ${currentStepNum}: ${step.error}`);
        } else if (outcome === 'rejected') {
          branchFilter = 'rejected';
          step.branchTaken = 'rejected';
          step.details = `Rejected by ${approvalData.approverRole} — routing to rejection branch`;
        } else {
          branchFilter = 'approved';
          step.branchTaken = 'approved';
          if (override === 'approved') {
            step.details = `Approved manually by ${approvalData.approverRole}`;
          }
        }
      }

      steps.push(step);

      if (step.status === 'failed') {
        continue;
      }

      const outgoingEdges = edges.filter((e: WorkflowEdge) => e.source === currentNodeId);
      const matchingEdges = branchFilter
        ? outgoingEdges.filter((edge) => {
            const cond = getEdgeBranchCondition(edge);
            if (branchFilter === 'rejected') return cond === 'rejected';
            return cond === 'approved' || cond === 'always';
          })
        : outgoingEdges;

      if (branchFilter === 'rejected' && matchingEdges.length === 0) {
        step.details = `${step.details} (no rejection path connected; workflow halted cleanly)`;
      }

      matchingEdges.forEach((edge: WorkflowEdge) => {
        if (!visited.has(edge.target)) {
          queue.push(edge.target);
        }
      });
    }

    const executionTime = Math.max(Date.now() - startTime, 120);
    const hasErrors = errors.length > 0;

    const endNode = nodes.find((n: WorkflowNode) => n.data.type === 'end');
    const shouldGenerateSummary = Boolean(endNode && (endNode.data as EndNodeData).summaryFlag);

    return {
      workflowId: 'sim-' + Date.now(),
      status: hasErrors ? 'partial' : 'success',
      steps,
      errors,
      executionTime,
      summary: hasErrors
        ? `Halted with ${errors.length} error${errors.length === 1 ? '' : 's'} after ${steps.length} steps`
        : `Completed all ${steps.length} steps cleanly`,
      summaryReport: shouldGenerateSummary
        ? generateSummaryReport(nodes, steps, executionTime, requestAmount, context)
        : undefined,
    };
  },
};

function generateStepDetails(
  node: WorkflowNode,
  requestAmount: number | undefined,
  context: Record<string, string>
): string {
  const data = node.data;

  switch (data.type) {
    case 'start':
      return `Workflow initiated: ${data.title} (${context.employee_name})`;
    case 'task': {
      const task = data as TaskNodeData;
      const due = task.dueDate ? ` (due ${task.dueDate})` : '';
      return `Task assigned to ${task.assignee || 'Unassigned'}${due}`;
    }
    case 'approval': {
      const approval = data as ApprovalNodeData;
      const threshold = approval.autoApproveThreshold ?? 0;
      const sla = approval.slaHours ? ` · ${approval.slaHours}h SLA` : '';
      if (requestAmount !== undefined && threshold > 0) {
        if (requestAmount <= threshold) {
          return `Auto-approved ($${requestAmount.toLocaleString()} <= $${threshold.toLocaleString()} threshold)`;
        }
        return `Approved by ${approval.approverRole} ($${requestAmount.toLocaleString()} > $${threshold.toLocaleString()} threshold)${sla}`;
      }
      return `Approved by ${approval.approverRole}${sla}`;
    }
    case 'automated': {
      const auto = data as AutomatedNodeData;
      const params = auto.parameters || {};
      const resolvedTarget = params.to
        ? interpolateTemplate(params.to, context)
        : params.channel
        ? interpolateTemplate(params.channel, context)
        : params.employeeId
        ? interpolateTemplate(params.employeeId, context)
        : '';
      const targetInfo = resolvedTarget ? ` → ${resolvedTarget}` : '';
      return `Executed: ${auto.actionLabel || 'Unconfigured action'}${targetInfo}`;
    }
    case 'end':
      return `Workflow completed: ${(data as EndNodeData).endMessage || 'Finished'}`;
    default:
      return 'Step executed';
  }
}

function generateSummaryReport(
  nodes: WorkflowNode[],
  steps: SimulationStep[],
  executionTime: number,
  requestAmount: number | undefined,
  context: Record<string, string>
): string {
  const taskNodes = nodes.filter((n) => n.data.type === 'task');
  const approvalNodes = nodes.filter((n) => n.data.type === 'approval');
  const automatedNodes = nodes.filter((n) => n.data.type === 'automated');

  const completedSteps = steps.filter((s) => s.status === 'completed').length;
  const failedSteps = steps.filter((s) => s.status === 'failed').length;

  let report = 'WORKFLOW EXECUTION SUMMARY REPORT\n';
  report += '==================================================\n\n';

  report += 'EXECUTION OVERVIEW\n';
  report += `  Subject              : ${context.employee_name} (${context.department})\n`;
  report += `  Total Steps Executed : ${steps.length}\n`;
  report += `  Completed            : ${completedSteps}\n`;
  report += `  Failed               : ${failedSteps}\n`;
  report += `  Execution Time       : ${executionTime}ms\n`;
  if (requestAmount !== undefined) {
    report += `  Test Request Amount  : $${requestAmount.toLocaleString()}\n`;
  }
  report += '\n';

  report += 'WORKFLOW COMPOSITION\n';
  report += `  Tasks       : ${taskNodes.length}\n`;
  report += `  Approvals   : ${approvalNodes.length}\n`;
  report += `  Automations : ${automatedNodes.length}\n\n`;

  if (taskNodes.length > 0) {
    report += 'TASK ASSIGNMENTS\n';
    taskNodes.forEach((node, index) => {
      const taskData = node.data as TaskNodeData;
      report += `  ${index + 1}. ${taskData.title}\n`;
      report += `     Assignee : ${taskData.assignee || 'Unassigned'}\n`;
      if (taskData.dueDate) {
        report += `     Due Date : ${taskData.dueDate}\n`;
      }
    });
    report += '\n';
  }

  if (approvalNodes.length > 0) {
    report += 'APPROVAL CHECKPOINTS\n';
    approvalNodes.forEach((node, index) => {
      const approvalData = node.data as ApprovalNodeData;
      report += `  ${index + 1}. ${approvalData.title}\n`;
      report += `     Approver : ${approvalData.approverRole}\n`;
      if (approvalData.autoApproveThreshold && approvalData.autoApproveThreshold > 0) {
        report += `     Auto-approve <= $${approvalData.autoApproveThreshold}\n`;
      }
    });
    report += '\n';
  }

  if (automatedNodes.length > 0) {
    report += 'AUTOMATED ACTIONS\n';
    automatedNodes.forEach((node, index) => {
      const autoData = node.data as AutomatedNodeData;
      report += `  ${index + 1}. ${autoData.title}\n`;
      report += `     Action : ${autoData.actionLabel || 'Not configured'}\n`;
    });
    report += '\n';
  }

  report += '==================================================\n';
  report += 'Generated: ' + new Date().toLocaleString() + '\n';

  return report;
}
