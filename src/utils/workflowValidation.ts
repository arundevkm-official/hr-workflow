import type { WorkflowNode, WorkflowEdge, ValidationError, WorkflowValidation } from '../types/workflow.types';
import { mockAutomations } from '../api/mockData';

const automationById = new Map(mockAutomations.map((a) => [a.id, a]));

export function validateWorkflow(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowValidation {
  const errors: ValidationError[] = [];

  // Skip validation for empty canvas
  if (nodes.length === 0) {
    return {
      isValid: true,
      errors: []
    };
  }

  // Check for start node
  const startNodes = nodes.filter(n => n.data.type === 'start');
  if (startNodes.length === 0) {
    errors.push({
      message: 'Workflow must have exactly one Start node',
      severity: 'error'
    });
  } else if (startNodes.length > 1) {
    errors.push({
      message: 'Workflow can only have one Start node',
      severity: 'error'
    });
  }

  // Check for end node
  const endNodes = nodes.filter(n => n.data.type === 'end');
  if (endNodes.length === 0) {
    errors.push({
      message: 'Workflow should have at least one End node',
      severity: 'warning'
    });
  }

  // Check for self-loops
  edges.forEach(edge => {
    if (edge.source === edge.target) {
      errors.push({
        nodeId: edge.source,
        edgeId: edge.id,
        message: 'A node cannot connect directly to itself',
        severity: 'error'
      });
    }
  });

  // Check for disconnected nodes
  const connectedNodes = new Set<string>();
  edges.forEach(edge => {
    connectedNodes.add(edge.source);
    connectedNodes.add(edge.target);
  });

  nodes.forEach(node => {
    if (!connectedNodes.has(node.id) && nodes.length > 1) {
      errors.push({
        nodeId: node.id,
        message: `Node "${node.data.label || 'Untitled'}" is not connected`,
        severity: 'warning'
      });
    }
  });

  // Check reachability from Start node for connected islands
  if (startNodes.length === 1 && nodes.length > 1) {
    const reachable = new Set<string>();
    const queue = [startNodes[0].id];
    const adj = new Map<string, string[]>();
    edges.forEach(edge => {
      const next = adj.get(edge.source) || [];
      next.push(edge.target);
      adj.set(edge.source, next);
    });

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (reachable.has(current)) continue;
      reachable.add(current);
      (adj.get(current) || []).forEach(target => {
        if (!reachable.has(target)) queue.push(target);
      });
    }

    nodes.forEach(node => {
      if (connectedNodes.has(node.id) && !reachable.has(node.id)) {
        errors.push({
          nodeId: node.id,
          message: `Node "${node.data.label || 'Untitled'}" is unreachable from the Start node`,
          severity: 'warning'
        });
      }
    });
  }

  // Check for cycles
  if (hasCycle(nodes, edges)) {
    errors.push({
      message: 'Workflow contains circular dependencies',
      severity: 'error'
    });
  }

  // Validate node-specific rules
  nodes.forEach(node => {
    const nodeErrors = validateNode(node, edges);
    errors.push(...nodeErrors);
  });

  return {
    isValid: errors.filter(e => e.severity === 'error').length === 0,
    errors
  };
}

function validateNode(node: WorkflowNode, edges: WorkflowEdge[]): ValidationError[] {
  const errors: ValidationError[] = [];
  const incomingEdges = edges.filter(e => e.target === node.id);
  const outgoingEdges = edges.filter(e => e.source === node.id);
  const todayStr = new Date().toISOString().split('T')[0];

  switch (node.data.type) {
    case 'start':
      if (!node.data.title || node.data.title.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'Start node must have a title',
          severity: 'error'
        });
      }
      if (incomingEdges.length > 0) {
        errors.push({
          nodeId: node.id,
          message: 'Start node should not have incoming connections',
          severity: 'error'
        });
      }
      if (outgoingEdges.length === 0) {
        errors.push({
          nodeId: node.id,
          message: 'Start node must have at least one outgoing connection',
          severity: 'error'
        });
      }
      break;

    case 'end':
      if (outgoingEdges.length > 0) {
        errors.push({
          nodeId: node.id,
          message: 'End node should not have outgoing connections',
          severity: 'error'
        });
      }
      if (!node.data.endMessage || node.data.endMessage.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'End node should have a completion message',
          severity: 'warning'
        });
      }
      break;

    case 'task':
      if (!node.data.title || node.data.title.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'Task node must have a title',
          severity: 'error'
        });
      }
      if (node.data.dueDate && node.data.dueDate < todayStr) {
        errors.push({
          nodeId: node.id,
          message: `Task "${node.data.title || 'Untitled'}" due date (${node.data.dueDate}) is in the past`,
          severity: 'warning'
        });
      }
      break;

    case 'approval':
      if (!node.data.title || node.data.title.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'Approval node must have a title',
          severity: 'error'
        });
      }
      if (!node.data.approverRole || node.data.approverRole.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'Approval node must select an approver role',
          severity: 'error'
        });
      }
      break;

    case 'automated': {
      if (!node.data.title || node.data.title.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'Automation node must have a title',
          severity: 'error'
        });
      }
      if (!node.data.actionId || node.data.actionId.trim() === '') {
        errors.push({
          nodeId: node.id,
          message: 'Automation node has no action selected',
          severity: 'warning'
        });
      } else {
        const schema = automationById.get(node.data.actionId);
        if (schema) {
          const params = node.data.parameters || {};
          const missing = schema.params.filter((p) => !params[p] || params[p].trim() === '');
          if (missing.length > 0) {
            errors.push({
              nodeId: node.id,
              message: `Automation "${node.data.title || schema.label}" is missing parameter(s): ${missing.join(', ')}`,
              severity: 'warning'
            });
          }
        }
      }
      break;
    }
  }

  return errors;
}

function hasCycle(nodes: WorkflowNode[], edges: WorkflowEdge[]): boolean {
  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  const adjList = new Map<string, string[]>();
  nodes.forEach(node => adjList.set(node.id, []));
  edges.forEach(edge => {
    const neighbors = adjList.get(edge.source) || [];
    neighbors.push(edge.target);
    adjList.set(edge.source, neighbors);
  });

  function dfs(nodeId: string): boolean {
    visited.add(nodeId);
    recursionStack.add(nodeId);

    const neighbors = adjList.get(nodeId) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) return true;
      } else if (recursionStack.has(neighbor)) {
        return true;
      }
    }

    recursionStack.delete(nodeId);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) {
      if (dfs(node.id)) return true;
    }
  }

  return false;
}

export function getNodeValidationMap(
  errors: ValidationError[]
): Record<string, { errors: ValidationError[]; warnings: ValidationError[] }> {
  const map: Record<string, { errors: ValidationError[]; warnings: ValidationError[] }> = {};
  errors.forEach(err => {
    if (!err.nodeId) return;
    if (!map[err.nodeId]) {
      map[err.nodeId] = { errors: [], warnings: [] };
    }
    if (err.severity === 'error') {
      map[err.nodeId].errors.push(err);
    } else {
      map[err.nodeId].warnings.push(err);
    }
  });
  return map;
}

export function exportWorkflow(nodes: WorkflowNode[], edges: WorkflowEdge[], name = 'HR Workflow'): string {
  const workflow = {
    version: '1.0',
    name,
    createdAt: new Date().toISOString(),
    nodes,
    edges
  };
  return JSON.stringify(workflow, null, 2);
}

export function importWorkflow(json: string): { name?: string; nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const workflow = JSON.parse(json);
  return {
    name: typeof workflow.name === 'string' ? workflow.name : undefined,
    nodes: workflow.nodes || [],
    edges: workflow.edges || []
  };
}
