import { describe, it, expect } from 'vitest';
import { workflowApi } from '../../api/workflowApi';
import { mockAutomations } from '../../api/mockData';
import { workflowTemplates } from '../../data/workflowTemplates';
import { nodeTemplates } from '../../data/nodeTemplates';
import { validateWorkflow } from '../../utils/workflowValidation';

describe('workflowApi - Automations, Templates & Simulation', () => {
  it('should return array of automation actions', async () => {
    const automations = await workflowApi.getAutomations();
    
    expect(Array.isArray(automations)).toBe(true);
    expect(automations.length).toBeGreaterThan(0);
  });

  it('should return automation actions with required properties', async () => {
    const automations = await workflowApi.getAutomations();
    
    automations.forEach(automation => {
      expect(automation).toHaveProperty('id');
      expect(automation).toHaveProperty('label');
      expect(automation).toHaveProperty('params');
      expect(typeof automation.id).toBe('string');
      expect(typeof automation.label).toBe('string');
      expect(Array.isArray(automation.params)).toBe(true);
    });
  });

  it('should include send-email automation', async () => {
    const automations = await workflowApi.getAutomations();
    const sendEmail = automations.find(a => a.id === 'send_email');
    
    expect(sendEmail).toBeDefined();
    expect(sendEmail?.label).toBe('Send Email');
  });

  it('should include create-document automation', async () => {
    const automations = await workflowApi.getAutomations();
    const createDoc = automations.find(a => a.id === 'generate_doc');
    
    expect(createDoc).toBeDefined();
    expect(createDoc?.label).toBe('Generate Document');
  });

  it('all workflow and node templates should be valid and reference valid mockAutomations', () => {
    const validActionIds = new Set(mockAutomations.map(a => a.id));

    workflowTemplates.forEach(tpl => {
      const validation = validateWorkflow(tpl.nodes, tpl.edges);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);

      tpl.nodes.forEach(node => {
        if (node.data.type === 'automated' && node.data.actionId) {
          expect(validActionIds.has(node.data.actionId)).toBe(true);
        }
      });
    });

    nodeTemplates.forEach(node => {
      if (node.data.type === 'automated' && node.data.actionId) {
        expect(validActionIds.has(node.data.actionId)).toBe(true);
      }
    });
  });

  it('should simulate happy path with threshold auto-approval and summary report', async () => {
    const expenseWorkflow = workflowTemplates.find(t => t.id === 'expense-approval')!;
    const result = await workflowApi.simulateWorkflow({
      workflow: { nodes: expenseWorkflow.nodes, edges: expenseWorkflow.edges },
      options: { mode: 'happy_path', requestAmount: 350 }
    });

    expect(result.status).toBe('success');
    expect(result.errors).toHaveLength(0);
    expect(result.steps.length).toBe(expenseWorkflow.nodes.length);
    expect(result.steps.some(s => s.details?.includes('Auto-approved ($350 <= $500'))).toBe(true);
    expect(result.summaryReport).toContain('WORKFLOW EXECUTION SUMMARY REPORT');
  });

  it('should simulate approval timeout and halt downstream steps', async () => {
    const onboarding = workflowTemplates.find(t => t.id === 'employee-onboarding')!;
    const result = await workflowApi.simulateWorkflow({
      workflow: { nodes: onboarding.nodes, edges: onboarding.edges },
      options: { mode: 'approval_timeout' }
    });

    expect(result.status).toBe('partial');
    expect(result.errors.length).toBe(1);
    expect(result.steps.some(s => s.status === 'failed')).toBe(true);
    expect(result.steps.length).toBeLessThan(onboarding.nodes.length);
  });

  it('routes conditional Approved vs Rejected branches and interpolates context variables', async () => {
    const leaveWorkflow = workflowTemplates.find(t => t.id === 'leave-request')!;

    const approvedRun = await workflowApi.simulateWorkflow({
      workflow: { nodes: leaveWorkflow.nodes, edges: leaveWorkflow.edges },
      options: {
        mode: 'happy_path',
        context: { employee_name: 'Jordan Lee', employee_email: 'jordan@company.com' },
      },
    });

    expect(approvedRun.status).toBe('success');
    expect(approvedRun.steps.some(s => s.nodeId === 'end-3')).toBe(true);
    expect(approvedRun.steps.some(s => s.nodeId === 'end-4')).toBe(false);

    const rejectedRun = await workflowApi.simulateWorkflow({
      workflow: { nodes: leaveWorkflow.nodes, edges: leaveWorkflow.edges },
      options: {
        mode: 'happy_path',
        context: { employee_name: 'Jordan Lee', employee_email: 'jordan@company.com' },
        approvalDecisions: { 'approval-4': 'rejected' },
      },
    });

    expect(rejectedRun.status).toBe('success');
    expect(rejectedRun.steps.some(s => s.nodeId === 'automated-8')).toBe(true);
    expect(rejectedRun.steps.some(s => s.nodeId === 'end-4')).toBe(true);
    expect(rejectedRun.steps.some(s => s.nodeId === 'end-3')).toBe(false);

    const declineStep = rejectedRun.steps.find(s => s.nodeId === 'automated-8');
    expect(declineStep?.resolvedPayload?.to).toBe('jordan@company.com');
    expect(declineStep?.resolvedPayload?.body).toContain('Jordan Lee');
  });
});
