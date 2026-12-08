import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import NodeEditPanel from '../panels/NodeEditPanel';
import type { WorkflowNode } from '../../types/workflow.types';

describe('NodeEditPanel', () => {
  it('resets form values cleanly when switching between nodes of the same type', () => {
    const taskA: WorkflowNode = {
      id: 'task-a',
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        type: 'task',
        label: 'Verify Documents',
        title: 'Verify Documents',
        assignee: 'Alice',
      },
    };

    const taskB: WorkflowNode = {
      id: 'task-b',
      type: 'custom',
      position: { x: 0, y: 120 },
      data: {
        type: 'task',
        label: 'Setup Laptop',
        title: 'Setup Laptop',
        assignee: 'Bob',
      },
    };

    const onUpdate = vi.fn();
    const onCommitHistory = vi.fn();
    const onDuplicate = vi.fn();
    const onDelete = vi.fn();

    const { rerender } = render(
      <NodeEditPanel
        node={taskA}
        onUpdate={onUpdate}
        onCommitHistory={onCommitHistory}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
    );

    expect((screen.getByLabelText(/Task Title/i) as HTMLInputElement).value).toBe('Verify Documents');
    expect((screen.getByLabelText(/Assignee/i) as HTMLInputElement).value).toBe('Alice');

    rerender(
      <NodeEditPanel
        node={taskB}
        onUpdate={onUpdate}
        onCommitHistory={onCommitHistory}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
    );

    expect((screen.getByLabelText(/Task Title/i) as HTMLInputElement).value).toBe('Setup Laptop');
    expect((screen.getByLabelText(/Assignee/i) as HTMLInputElement).value).toBe('Bob');
  });

  it('preserves pre-configured parameters on automated nodes on initial mount', () => {
    const automatedNode: WorkflowNode = {
      id: 'auto-1',
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        type: 'automated',
        label: 'Send Welcome Email',
        title: 'Send Welcome Email',
        actionId: 'send_email',
        actionLabel: 'Send Email',
        parameters: {
          to: 'hire@company.com',
          subject: 'Welcome!',
          body: 'Glad to have you.',
        },
      },
    };

    render(
      <NodeEditPanel
        node={automatedNode}
        onUpdate={vi.fn()}
        onCommitHistory={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect((screen.getByPlaceholderText('Enter to...') as HTMLInputElement).value).toBe('hire@company.com');
    expect((screen.getByPlaceholderText('Enter subject...') as HTMLInputElement).value).toBe('Welcome!');
  });

  it('updates task title live as user types', () => {
    const taskNode: WorkflowNode = {
      id: 'task-1',
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        type: 'task',
        label: 'Old Title',
        title: 'Old Title',
      },
    };
    const onUpdate = vi.fn();

    render(
      <NodeEditPanel
        node={taskNode}
        onUpdate={onUpdate}
        onCommitHistory={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const input = screen.getByLabelText(/Task Title/i);
    fireEvent.change(input, { target: { value: 'New Onboarding Task' } });

    expect(onUpdate).toHaveBeenCalledWith('task-1', {
      title: 'New Onboarding Task',
      label: 'New Onboarding Task',
    });
  });

  it('warns on duplicate metadata keys and inserts variables into automated params', () => {
    const startNode: WorkflowNode = {
      id: 'start-dup',
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        type: 'start',
        label: 'Start',
        title: 'Start',
        metadata: { department: 'HR' },
      },
    };

    const { rerender } = render(
      <NodeEditPanel
        node={startNode}
        onUpdate={vi.fn()}
        onCommitHistory={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Add/i }));
    const keyInputs = screen.getAllByPlaceholderText(/Key \(e\.g\., department\)/i);
    fireEvent.change(keyInputs[1], { target: { value: 'department' } });

    expect(screen.getByText(/Duplicate key \(department\)/i)).toBeInTheDocument();

    const automatedNode: WorkflowNode = {
      id: 'auto-var',
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        type: 'automated',
        label: 'Slack',
        title: 'Slack',
        actionId: 'send_slack',
        actionLabel: 'Send Slack Notification',
        parameters: { channel: '#hr', message: '' },
      },
    };

    const onUpdate = vi.fn();
    rerender(
      <NodeEditPanel
        node={automatedNode}
        onUpdate={onUpdate}
        onCommitHistory={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '{{employee_name}}' }));
    expect(onUpdate).toHaveBeenCalledWith('auto-var', {
      parameters: { channel: '#hr', message: '{{employee_name}}' },
    });
  });
});
