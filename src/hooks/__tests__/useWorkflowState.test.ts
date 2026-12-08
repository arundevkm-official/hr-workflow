import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWorkflowState } from '../useWorkflowState';

describe('useWorkflowState', () => {
  it('supports spliceNodeOnEdge and atomic undo/redo', () => {
    const { result } = renderHook(() => useWorkflowState());

    act(() => {
      result.current.addNode('start', { x: 100, y: 100 });
      result.current.addNode('end', { x: 100, y: 500 });
    });

    const startId = result.current.nodes[0].id;
    const endId = result.current.nodes[1].id;

    act(() => {
      result.current.addEdge({
        source: startId,
        target: endId,
        sourceHandle: null,
        targetHandle: null,
      });
    });

    expect(result.current.edges).toHaveLength(1);
    const originalEdgeId = result.current.edges[0].id;

    act(() => {
      result.current.spliceNodeOnEdge(originalEdgeId, 'task');
    });

    expect(result.current.nodes).toHaveLength(3);
    expect(result.current.edges).toHaveLength(2);
    const splicedNode = result.current.nodes[2];
    expect(splicedNode.position).toEqual({ x: 100, y: 300 });
    expect(result.current.edges.some((e) => e.source === startId && e.target === splicedNode.id)).toBe(true);
    expect(result.current.edges.some((e) => e.source === splicedNode.id && e.target === endId)).toBe(true);

    // Single undo reverts the splice back to 2 nodes and 1 edge
    act(() => {
      result.current.undo();
    });

    expect(result.current.nodes).toHaveLength(2);
    expect(result.current.edges).toHaveLength(1);
    expect(result.current.edges[0].id).toBe(originalEdgeId);
  });

  it('manages multiple workflows in the library and switches cleanly', () => {
    const { result } = renderHook(() => useWorkflowState());

    const firstId = result.current.activeWorkflowId;
    act(() => {
      result.current.addNode('start', { x: 0, y: 0 });
    });
    expect(result.current.nodes).toHaveLength(1);

    let secondId = '';
    act(() => {
      secondId = result.current.createNewWorkflow('Second Process');
    });

    expect(result.current.activeWorkflowId).toBe(secondId);
    expect(result.current.workflowName).toBe('Second Process');
    expect(result.current.nodes).toHaveLength(0);
    expect(result.current.savedWorkflows.length).toBe(2);

    act(() => {
      result.current.switchWorkflow(firstId);
    });

    expect(result.current.activeWorkflowId).toBe(firstId);
    expect(result.current.nodes).toHaveLength(1);

    act(() => {
      const deleted = result.current.deleteSavedWorkflow(secondId);
      expect(deleted).toBe(true);
    });

    expect(result.current.savedWorkflows.length).toBe(1);
  });

  it('duplicates nodes with non-colliding IDs', () => {
    const { result } = renderHook(() => useWorkflowState());

    act(() => {
      result.current.addNode('task', { x: 50, y: 50 });
    });

    const firstId = result.current.nodes[0].id;
    act(() => {
      result.current.duplicateNode(firstId);
    });

    expect(result.current.nodes).toHaveLength(2);
    expect(result.current.nodes[1].id).not.toBe(firstId);
    expect(result.current.nodes[1].data.label).toContain('(Copy)');
  });
});
