import type { WorkflowNode } from '../types/workflow.types';

export const nodeTemplates: WorkflowNode[] = [
  {
    id: 'template-employee-onboarding-start',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'start',
      label: 'Employee Onboarding',
      title: 'New Employee Onboarding',
      metadata: {
        department: 'Engineering',
        priority: 'High',
      },
    },
  },
  {
    id: 'template-background-check',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'task',
      label: 'Background Check',
      title: 'Complete Background Check',
      description: 'Verify candidate employment history, identity, and credentials.',
      assignee: 'HR Coordinator',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    },
  },
  {
    id: 'template-manager-approval',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'approval',
      label: 'Manager Approval',
      title: 'Direct Manager Approval',
      approverRole: 'Manager',
      autoApproveThreshold: 0,
    },
  },
  {
    id: 'template-send-offer-letter',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'automated',
      label: 'Send Offer Letter',
      title: 'Send Offer Letter',
      actionId: 'send_email',
      actionLabel: 'Send Email',
      parameters: {
        to: '{{candidate_email}}',
        subject: 'Welcome to the team — Your Offer Letter',
        body: 'Please review and sign your attached employment offer.',
      },
    },
  },
  {
    id: 'template-expense-approval',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'approval',
      label: 'Expense Approval',
      title: 'Expense Report Approval',
      approverRole: 'Manager',
      autoApproveThreshold: 500,
    },
  },
  {
    id: 'template-create-it-ticket',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'automated',
      label: 'Create IT Ticket',
      title: 'Provision Workstation & Accounts',
      actionId: 'create_ticket',
      actionLabel: 'Create IT Ticket',
      parameters: {
        category: 'Onboarding Hardware',
        priority: 'High',
        description: 'Prepare laptop, SSO account, and security badge.',
      },
    },
  },
  {
    id: 'template-workflow-complete',
    type: 'custom',
    position: { x: 0, y: 0 },
    data: {
      type: 'end',
      label: 'Process Complete',
      endMessage: 'Process Completed Successfully',
      summaryFlag: true,
    },
  },
];
