import { describe, it, expect } from 'vitest';
import { validateWorkflow, getNodeValidationMap } from '../../utils/workflowValidation';
import { sanitizeFilename, validateWorkflowJSON } from '../../utils/security';
import { computeAutoLayoutPositions } from '../../utils/autoLayout';
import type { WorkflowNode, WorkflowEdge } from '../../types/workflow.types';

describe('workflowValidation - Simple Tests', () => {
  it('should return valid for empty workflow', () => {
    const result = validateWorkflow([], []);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should require exactly one start node', () => {
    const nodes: WorkflowNode[] = [
      {
        id: '1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'task', label: 'Task 1', title: 'Task', description: '', dueDate: '' }
      }
    ];
    const result = validateWorkflow(nodes, []);
    
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.message.includes('Start node'))).toBe(true);
  });

  it('should detect multiple start nodes', () => {
    const nodes: WorkflowNode[] = [
      {
        id: '1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'start', label: 'Start 1', title: 'Start 1' }
      },
      {
        id: '2',
        type: 'custom',
        position: { x: 100, y: 0 },
        data: { type: 'start', label: 'Start 2', title: 'Start 2' }
      }
    ];
    const result = validateWorkflow(nodes, []);
    
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.message.includes('only have one Start node'))).toBe(true);
  });

  it('should warn about missing end node', () => {
    const nodes: WorkflowNode[] = [
      {
        id: '1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'start', label: 'Start', title: 'Start' }
      }
    ];
    const result = validateWorkflow(nodes, []);
    
    expect(result.errors.some(e => e.message.includes('End node') && e.severity === 'warning')).toBe(true);
  });

  it('should detect disconnected nodes', () => {
    const nodes: WorkflowNode[] = [
      {
        id: '1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'start', label: 'Start', title: 'Start' }
      },
      {
        id: '2',
        type: 'custom',
        position: { x: 100, y: 0 },
        data: { type: 'task', label: 'Disconnected Task', title: 'Task', description: '', dueDate: '' }
      },
      {
        id: '3',
        type: 'custom',
        position: { x: 200, y: 0 },
        data: { type: 'end', label: 'End', endMessage: '' }
      }
    ];
    const edges: WorkflowEdge[] = [
      { id: 'e1-3', source: '1', target: '3', type: 'smoothstep' }
    ];
    
    const result = validateWorkflow(nodes, edges);
    expect(result.errors.some(e => e.message.includes('not connected') && e.nodeId === '2')).toBe(true);
  });

  it('should detect cycles in workflow', () => {
    const nodes: WorkflowNode[] = [
      {
        id: '1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'start', label: 'Start', title: 'Start' }
      },
      {
        id: '2',
        type: 'custom',
        position: { x: 100, y: 0 },
        data: { type: 'task', label: 'Task 1', title: 'Task', description: '', dueDate: '' }
      },
      {
        id: '3',
        type: 'custom',
        position: { x: 200, y: 0 },
        data: { type: 'task', label: 'Task 2', title: 'Task', description: '', dueDate: '' }
      }
    ];
    const edges: WorkflowEdge[] = [
      { id: 'e1-2', source: '1', target: '2', type: 'smoothstep' },
      { id: 'e2-3', source: '2', target: '3', type: 'smoothstep' },
      { id: 'e3-2', source: '3', target: '2', type: 'smoothstep' } // Creates cycle
    ];
    
    const result = validateWorkflow(nodes, edges);
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.message.includes('circular dependencies'))).toBe(true);
  });

  it('should reject direct self-loops', () => {
    const nodes: WorkflowNode[] = [
      {
        id: '1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'start', label: 'Start', title: 'Start' }
      },
      {
        id: '2',
        type: 'custom',
        position: { x: 0, y: 120 },
        data: { type: 'end', label: 'End', endMessage: 'Done' }
      }
    ];
    const edges: WorkflowEdge[] = [
      { id: 'e1-2', source: '1', target: '2', type: 'smoothstep' },
      { id: 'e1-1', source: '1', target: '1', type: 'smoothstep' }
    ];

    const result = validateWorkflow(nodes, edges);
    expect(result.isValid).toBe(false);
    expect(result.errors.some(e => e.message.includes('connect directly to itself'))).toBe(true);
  });

  it('should warn when automated node has no selected action and group by nodeId', () => {
    const nodes: WorkflowNode[] = [
      {
        id: 's1',
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { type: 'start', label: 'Start', title: 'Start' }
      },
      {
        id: 'a1',
        type: 'custom',
        position: { x: 0, y: 100 },
        data: { type: 'automated', label: 'Notify', title: 'Notify' }
      },
      {
        id: 'e1',
        type: 'custom',
        position: { x: 0, y: 200 },
        data: { type: 'end', label: 'Done', endMessage: 'Done' }
      }
    ];
    const edges: WorkflowEdge[] = [
      { id: 'e-sa', source: 's1', target: 'a1' },
      { id: 'e-ae', source: 'a1', target: 'e1' }
    ];

    const result = validateWorkflow(nodes, edges);
    expect(result.isValid).toBe(true);
    const map = getNodeValidationMap(result.errors);
    expect(map['a1']?.warnings.some(w => w.message.includes('no action selected'))).toBe(true);
  });

  it('should sanitize filenames and validate workflow JSON payloads', () => {
    expect(sanitizeFilename('Employee Onboarding / Q1*')).toBe('Employee-Onboarding-Q1');
    expect(sanitizeFilename('   ')).toBe('hr-workflow');

    expect(validateWorkflowJSON({
      nodes: [{ id: 'n1', position: { x: 10, y: 20 }, data: { type: 'start', label: 'S', title: 'S' } }],
      edges: []
    })).toBe(true);

    expect(validateWorkflowJSON({
      nodes: [{ id: 'n1', position: { x: 10, y: 20 }, data: { type: 'invalid_type' } }],
      edges: []
    })).toBe(false);
  });

  it('warns on missing automation parameters and past task due dates', () => {
    const nodes: WorkflowNode[] = [
      { id: 's1', type: 'custom', position: { x: 0, y: 0 }, data: { type: 'start', label: 'S', title: 'S' } },
      { id: 't1', type: 'custom', position: { x: 0, y: 100 }, data: { type: 'task', label: 'T', title: 'Old Task', dueDate: '2020-01-01' } },
      { id: 'a1', type: 'custom', position: { x: 0, y: 200 }, data: { type: 'automated', label: 'A', title: 'Email', actionId: 'send_email', parameters: { to: '' } } },
      { id: 'e1', type: 'custom', position: { x: 0, y: 300 }, data: { type: 'end', label: 'E', endMessage: 'Done' } },
    ];
    const edges: WorkflowEdge[] = [
      { id: 'e1', source: 's1', target: 't1' },
      { id: 'e2', source: 't1', target: 'a1' },
      { id: 'e3', source: 'a1', target: 'e1' },
    ];

    const result = validateWorkflow(nodes, edges);
    expect(result.isValid).toBe(true);
    expect(result.errors.some(e => e.nodeId === 't1' && e.message.includes('in the past'))).toBe(true);
    expect(result.errors.some(e => e.nodeId === 'a1' && e.message.includes('missing parameter(s)'))).toBe(true);
  });

  it('computes topological auto-layout levels cleanly including branches and disconnected nodes', () => {
    const nodes: WorkflowNode[] = [
      { id: 's', type: 'custom', position: { x: 0, y: 0 }, data: { type: 'start', label: 'S', title: 'S' } },
      { id: 'b1', type: 'custom', position: { x: 0, y: 0 }, data: { type: 'task', label: 'B1', title: 'B1' } },
      { id: 'b2', type: 'custom', position: { x: 0, y: 0 }, data: { type: 'task', label: 'B2', title: 'B2' } },
      { id: 'e', type: 'custom', position: { x: 0, y: 0 }, data: { type: 'end', label: 'E', endMessage: 'Done' } },
      { id: 'iso', type: 'custom', position: { x: 0, y: 0 }, data: { type: 'task', label: 'Iso', title: 'Iso' } },
    ];
    const edges: WorkflowEdge[] = [
      { id: '1', source: 's', target: 'b1' },
      { id: '2', source: 's', target: 'b2' },
      { id: '3', source: 'b1', target: 'e' },
      { id: '4', source: 'b2', target: 'e' },
    ];

    const pos = computeAutoLayoutPositions(nodes, edges);
    expect(pos.get('b1')!.y).toBe(pos.get('b2')!.y);
    expect(pos.get('b1')!.x).not.toBe(pos.get('b2')!.x);
    expect(pos.get('e')!.y).toBeGreaterThan(pos.get('b1')!.y);
    expect(pos.get('iso')!.y).toBeGreaterThan(pos.get('s')!.y);
  });
});
