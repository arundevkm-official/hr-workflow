import type { NodeType, WorkflowNode, WorkflowEdge } from '../types/workflow.types';

const VALID_NODE_TYPES: ReadonlySet<NodeType> = new Set([
  'start',
  'task',
  'approval',
  'automated',
  'end',
]);

/**
 * Sanitizes user input to prevent XSS attacks
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>]/g, '') // Remove angle brackets
    .trim()
    .slice(0, 1000); // Limit length
}

/**
 * Sanitizes a filename for safe downloads
 */
export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._\s-]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || 'hr-workflow';
}

/**
 * Validates workflow node count to prevent DoS
 */
export function validateWorkflowSize(nodeCount: number, edgeCount: number): boolean {
  return nodeCount <= 1000 && edgeCount <= 2000;
}

/**
 * Validates JSON structure for workflow import
 */
export function validateWorkflowJSON(
  data: unknown
): data is { name?: string; nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const obj = data as Record<string, unknown>;

  if (
    !Array.isArray(obj.nodes) ||
    !Array.isArray(obj.edges) ||
    obj.nodes.length > 1000 ||
    obj.edges.length > 2000
  ) {
    return false;
  }

  const nodesValid = obj.nodes.every((n) => {
    if (!n || typeof n !== 'object') return false;
    const node = n as Record<string, unknown>;
    if (typeof node.id !== 'string' || !node.id) return false;
    if (!node.position || typeof node.position !== 'object') return false;
    const pos = node.position as Record<string, unknown>;
    if (typeof pos.x !== 'number' || typeof pos.y !== 'number') return false;
    if (!node.data || typeof node.data !== 'object') return false;
    const nodeData = node.data as Record<string, unknown>;
    return typeof nodeData.type === 'string' && VALID_NODE_TYPES.has(nodeData.type as NodeType);
  });

  if (!nodesValid) return false;

  const edgesValid = obj.edges.every((e) => {
    if (!e || typeof e !== 'object') return false;
    const edge = e as Record<string, unknown>;
    return (
      typeof edge.id === 'string' &&
      typeof edge.source === 'string' &&
      typeof edge.target === 'string'
    );
  });

  return edgesValid;
}

/**
 * Validates file size
 */
export function validateFileSize(content: string, maxSizeMB: number = 5): boolean {
  return content.length <= maxSizeMB * 1024 * 1024;
}

/**
 * Safe JSON parse with validation
 */
export function safeJSONParse<T>(json: string, validator: (data: unknown) => data is T): T | null {
  try {
    const data = JSON.parse(json);
    return validator(data) ? data : null;
  } catch {
    return null;
  }
}
