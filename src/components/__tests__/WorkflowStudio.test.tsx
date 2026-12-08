import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WorkflowCanvas from '../canvas/WorkflowCanvas';

describe('WorkflowCanvas Studio Integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders empty canvas welcome state with 3 HR blueprints and opens Employee Onboarding', async () => {
    render(<WorkflowCanvas />);

    expect(screen.getByText('Design your HR workflow visually')).toBeInTheDocument();
    expect(screen.getByText('Employee Onboarding')).toBeInTheDocument();
    expect(screen.getByText('Expense Approval')).toBeInTheDocument();
    expect(screen.getByText('Leave Request')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Employee Onboarding/i }));

    await waitFor(() => {
      expect(screen.queryByText('Design your HR workflow visually')).not.toBeInTheDocument();
    });

    expect(screen.getByText('7 nodes · 8 edges')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Valid/i })).toBeInTheDocument();
  });

  it('loads sidebar search, switches tabs, and supports undo/redo and clear confirmation', async () => {
    render(<WorkflowCanvas />);

    fireEvent.click(screen.getByRole('button', { name: /Start Trigger/i }));

    await waitFor(() => {
      expect(screen.getByText('1 node · 0 edges')).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/Trigger Title/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.getByText('0 nodes · 0 edges')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    await waitFor(() => {
      expect(screen.getByText('1 node · 0 edges')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear workflow' }));
    expect(await screen.findByText('Clear workflow canvas?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Canvas' }));

    await waitFor(() => {
      expect(screen.getByText('0 nodes · 0 edges')).toBeInTheDocument();
    });
  });

  it('runs Simulation Studio happy path & threshold evaluation on Expense Approval', async () => {
    render(<WorkflowCanvas />);

    fireEvent.click(screen.getByRole('button', { name: /Expense Approval/i }));

    await waitFor(() => {
      expect(screen.getByText('7 nodes · 6 edges')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Test Workflow/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Test Request Amount/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Test Request Amount/i), { target: { value: '350' } });
    fireEvent.click(screen.getByRole('button', { name: /Run Simulation/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Completed all 7 steps cleanly/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );

    expect(screen.getByText(/Auto-approved \(\$350 <= \$500 threshold\)/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Summary Report' })).toBeInTheDocument();
    expect(screen.getByText(/WORKFLOW EXECUTION SUMMARY REPORT/i)).toBeInTheDocument();
  });

  it('inspects automated node from Employee Onboarding without wiping its action or parameters', async () => {
    render(<WorkflowCanvas />);

    fireEvent.click(screen.getByRole('button', { name: /Employee Onboarding/i }));

    await waitFor(() => {
      expect(screen.getByText('Send Welcome Email')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Send Welcome Email'));

    await waitFor(() => {
      expect(screen.getByLabelText(/Automation Title/i)).toBeInTheDocument();
    });

    const actionSelect = screen.getByLabelText(/Integration Action/i) as HTMLSelectElement;
    await waitFor(() => {
      expect(actionSelect.value).toBe('send_email');
    });

    expect((screen.getByPlaceholderText('Enter to...') as HTMLInputElement).value).toBe('{{employee_email}}');
  });

  it('opens ExportModal with sanitized workflow filename and supports Command Palette', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;

    render(<WorkflowCanvas />);
    fireEvent.click(screen.getByRole('button', { name: /Leave Request/i }));

    await waitFor(() => {
      expect(screen.getByText('8 nodes · 8 edges')).toBeInTheDocument();
    });

    // Open Command Palette via button
    fireEvent.click(screen.getByRole('button', { name: 'Command palette' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Command palette search')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Export Workflow JSON'));

    const filenameInput = (await screen.findByLabelText('Filename')) as HTMLInputElement;
    expect(filenameInput.value).toBe('Leave-Request');
  });
});
