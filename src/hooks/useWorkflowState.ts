import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  MarkerType,
  addEdge as rfAddEdge,
  applyNodeChanges,
  applyEdgeChanges,
  type Connection,
  type NodeChange,
  type EdgeChange,
} from '@xyflow/react';
import type {
  WorkflowNode,
  WorkflowEdge,
  WorkflowNodeData,
  WorkflowEdgeData,
  NodeType,
  SavedWorkflowMeta,
} from '../types/workflow.types';
import { validateWorkflowJSON } from '../utils/security';

const LEGACY_STORAGE_KEY = 'hr-workflow-studio:v1';
const LIBRARY_STORAGE_KEY = 'hr-workflow-studio:library:v1';
const ACTIVE_ID_STORAGE_KEY = 'hr-workflow-studio:active:v1';
const MAX_HISTORY_SIZE = 50;

interface StoredWorkflow {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  updatedAt: string;
}

interface HistorySnapshot {
  workflowName: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

function createWorkflowId(): string {
  return `wf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadInitialLibrary(): { activeId: string; workflows: Record<string, StoredWorkflow> } {
  const defaultId = 'wf-default';
  const fallback: Record<string, StoredWorkflow> = {
    [defaultId]: {
      id: defaultId,
      name: 'Untitled HR Workflow',
      nodes: [],
      edges: [],
      updatedAt: new Date().toISOString(),
    },
  };

  try {
    const rawLib = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (rawLib) {
      const parsedLib = JSON.parse(rawLib) as Record<string, StoredWorkflow>;
      const validEntries: Record<string, StoredWorkflow> = {};
      Object.values(parsedLib || {}).forEach((wf) => {
        if (wf && typeof wf.id === 'string' && validateWorkflowJSON(wf)) {
          validEntries[wf.id] = {
            id: wf.id,
            name: typeof wf.name === 'string' && wf.name.trim() ? wf.name : 'Untitled HR Workflow',
            nodes: wf.nodes,
            edges: wf.edges,
            updatedAt: typeof wf.updatedAt === 'string' ? wf.updatedAt : new Date().toISOString(),
          };
        }
      });

      const ids = Object.keys(validEntries);
      if (ids.length > 0) {
        const storedActive = localStorage.getItem(ACTIVE_ID_STORAGE_KEY);
        const activeId = storedActive && validEntries[storedActive] ? storedActive : ids[0];
        return { activeId, workflows: validEntries };
      }
    }

    // Migrate legacy single-workflow storage if present
    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (validateWorkflowJSON(parsedLegacy)) {
        return {
          activeId: defaultId,
          workflows: {
            [defaultId]: {
              id: defaultId,
              name:
                typeof parsedLegacy.name === 'string' && parsedLegacy.name.trim()
                  ? parsedLegacy.name
                  : 'Untitled HR Workflow',
              nodes: parsedLegacy.nodes,
              edges: parsedLegacy.edges,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }

  return { activeId: defaultId, workflows: fallback };
}

let uniqueSeq = 1;
function generateNodeId(prefix: string, existingNodes: WorkflowNode[]): string {
  const existing = new Set(existingNodes.map((n) => n.id));
  let candidate = `${prefix}-${uniqueSeq++}`;
  while (existing.has(candidate)) {
    candidate = `${prefix}-${uniqueSeq++}`;
  }
  return candidate;
}

export function getEdgeColorForNodeType(type?: NodeType | string): string {
  switch (type) {
    case 'start':
      return '#059669';
    case 'task':
      return '#2563eb';
    case 'approval':
      return '#d97706';
    case 'automated':
      return '#7c3aed';
    case 'end':
      return '#e11d48';
    default:
      return '#64748b';
  }
}

export function getEdgeColorForCondition(
  condition?: WorkflowEdgeData['condition'],
  sourceNodeType?: NodeType | string
): string {
  if (condition === 'approved') return '#059669';
  if (condition === 'rejected') return '#e11d48';
  return getEdgeColorForNodeType(sourceNodeType);
}

export function useWorkflowState() {
  const [initialStore] = useState(() => loadInitialLibrary());
  const initialActive = initialStore.workflows[initialStore.activeId];

  const [library, setLibrary] = useState<Record<string, StoredWorkflow>>(initialStore.workflows);
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(initialStore.activeId);

  const [workflowName, setWorkflowNameState] = useState<string>(initialActive.name);
  const [nodes, setNodes] = useState<WorkflowNode[]>(initialActive.nodes);
  const [edges, setEdges] = useState<WorkflowEdge[]>(initialActive.edges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const initialSnapshot: HistorySnapshot = {
    workflowName: initialActive.name,
    nodes: initialActive.nodes,
    edges: initialActive.edges,
  };

  const [historyState, setHistoryState] = useState<{
    items: HistorySnapshot[];
    index: number;
  }>(() => ({
    items: [initialSnapshot],
    index: 0,
  }));

  const historyRef = useRef<{ items: HistorySnapshot[]; index: number }>({
    items: [initialSnapshot],
    index: 0,
  });
  useEffect(() => {
    historyRef.current = historyState;
  }, [historyState]);

  const latestRef = useRef<HistorySnapshot>(initialSnapshot);
  useEffect(() => {
    latestRef.current = { workflowName, nodes, edges };
  }, [workflowName, nodes, edges]);

  const editDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  const setSelectedNode = useCallback((node: WorkflowNode | null) => {
    setSelectedNodeId(node?.id ?? null);
    if (node) setSelectedEdgeId(null);
  }, []);

  const selectEdge = useCallback((edgeId: string | null) => {
    setSelectedEdgeId(edgeId);
    if (edgeId) setSelectedNodeId(null);
  }, []);

  // Persist active workflow + library to localStorage without calling setState in an effect
  useEffect(() => {
    try {
      const next: Record<string, StoredWorkflow> = {
        ...library,
        [activeWorkflowId]: {
          id: activeWorkflowId,
          name: workflowName,
          nodes,
          edges,
          updatedAt: new Date().toISOString(),
        },
      };
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(next));
      localStorage.setItem(ACTIVE_ID_STORAGE_KEY, activeWorkflowId);
    } catch {
      // Ignore quota errors
    }
  }, [library, activeWorkflowId, workflowName, nodes, edges]);

  const savedWorkflows: SavedWorkflowMeta[] = useMemo(() => {
    const merged: Record<string, StoredWorkflow> = {
      ...library,
      [activeWorkflowId]: {
        id: activeWorkflowId,
        name: workflowName,
        nodes,
        edges,
        updatedAt: library[activeWorkflowId]?.updatedAt ?? new Date().toISOString(),
      },
    };
    return Object.values(merged)
      .map((wf) => ({
        id: wf.id,
        name: wf.name,
        nodeCount: wf.nodes.length,
        edgeCount: wf.edges.length,
        updatedAt: wf.updatedAt,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [library, activeWorkflowId, workflowName, nodes, edges]);

  const pushSnapshot = useCallback((snapshot: HistorySnapshot) => {
    const prev = historyRef.current;
    const current = prev.items[prev.index];
    if (
      current &&
      current.workflowName === snapshot.workflowName &&
      JSON.stringify(current.nodes) === JSON.stringify(snapshot.nodes) &&
      JSON.stringify(current.edges) === JSON.stringify(snapshot.edges)
    ) {
      return;
    }

    const nextItems = prev.items.slice(0, prev.index + 1);
    nextItems.push({
      workflowName: snapshot.workflowName,
      nodes: snapshot.nodes,
      edges: snapshot.edges,
    });

    if (nextItems.length > MAX_HISTORY_SIZE) {
      nextItems.shift();
    }

    const nextState = {
      items: nextItems,
      index: nextItems.length - 1,
    };
    historyRef.current = nextState;
    setHistoryState(nextState);
  }, []);

  const resetHistoryTo = useCallback((snapshot: HistorySnapshot) => {
    if (editDebounceRef.current) {
      clearTimeout(editDebounceRef.current);
      editDebounceRef.current = null;
    }
    const nextState = { items: [snapshot], index: 0 };
    historyRef.current = nextState;
    setHistoryState(nextState);
  }, []);

  const saveToHistory = useCallback(() => {
    if (editDebounceRef.current) {
      clearTimeout(editDebounceRef.current);
      editDebounceRef.current = null;
    }
    pushSnapshot(latestRef.current);
  }, [pushSnapshot]);

  const setWorkflowName = useCallback(
    (name: string) => {
      setWorkflowNameState(name);
      latestRef.current.workflowName = name;
      if (editDebounceRef.current) {
        clearTimeout(editDebounceRef.current);
      }
      editDebounceRef.current = setTimeout(() => {
        pushSnapshot({ ...latestRef.current, workflowName: name });
      }, 450);
    },
    [pushSnapshot]
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<WorkflowNode>[]) => {
      const updated = applyNodeChanges(changes, latestRef.current.nodes);
      latestRef.current.nodes = updated;
      setNodes(updated);
      if (changes.some((c) => c.type === 'remove')) {
        setSelectedNodeId((prev) => (updated.some((n) => n.id === prev) ? prev : null));
        pushSnapshot({ ...latestRef.current, nodes: updated });
      }
    },
    [pushSnapshot]
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<WorkflowEdge>[]) => {
      const updated = applyEdgeChanges(changes, latestRef.current.edges);
      latestRef.current.edges = updated;
      setEdges(updated);
      if (changes.some((c) => c.type === 'remove')) {
        setSelectedEdgeId((prev) => (updated.some((e) => e.id === prev) ? prev : null));
        pushSnapshot({ ...latestRef.current, edges: updated });
      }
    },
    [pushSnapshot]
  );

  const addNode = useCallback(
    (type: NodeType, position?: { x: number; y: number }) => {
      const currentNodes = latestRef.current.nodes;
      const id = generateNodeId(type, currentNodes);
      const fallbackPos = position ?? {
        x: 320 + (currentNodes.length % 3) * 40,
        y: 120 + currentNodes.length * 70,
      };
      const created: WorkflowNode = {
        id,
        type: 'custom',
        position: fallbackPos,
        data: createDefaultNodeData(type),
      };
      const updated = [...currentNodes, created];
      latestRef.current.nodes = updated;
      setNodes(updated);
      setSelectedNodeId(created.id);
      setSelectedEdgeId(null);
      pushSnapshot({ ...latestRef.current, nodes: updated });
      return created;
    },
    [pushSnapshot]
  );

  const pasteNode = useCallback(
    (source: WorkflowNode) => {
      const currentNodes = latestRef.current.nodes;
      const id = generateNodeId(source.data.type, currentNodes);
      const clonedData: WorkflowNodeData = {
        ...structuredClone(source.data),
        label: `${source.data.label} (Copy)`,
        ...('title' in source.data ? { title: `${source.data.title} (Copy)` } : {}),
      } as WorkflowNodeData;
      const duplicated: WorkflowNode = {
        ...source,
        id,
        selected: false,
        position: {
          x: source.position.x + 44,
          y: source.position.y + 44,
        },
        data: clonedData,
      };
      const updated = [...currentNodes, duplicated];
      latestRef.current.nodes = updated;
      setNodes(updated);
      setSelectedNodeId(duplicated.id);
      setSelectedEdgeId(null);
      pushSnapshot({ ...latestRef.current, nodes: updated });
      return duplicated;
    },
    [pushSnapshot]
  );

  const duplicateNode = useCallback(
    (nodeId: string) => {
      const source = latestRef.current.nodes.find((n) => n.id === nodeId);
      if (!source) return;
      return pasteNode(source);
    },
    [pasteNode]
  );

  const updateNodeData = useCallback(
    (nodeId: string, newData: Partial<WorkflowNodeData>) => {
      const updated = latestRef.current.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, data: { ...node.data, ...newData } as WorkflowNodeData }
          : node
      );
      latestRef.current.nodes = updated;
      setNodes(updated);
      if (editDebounceRef.current) {
        clearTimeout(editDebounceRef.current);
      }
      editDebounceRef.current = setTimeout(() => {
        pushSnapshot({ ...latestRef.current, nodes: updated });
      }, 450);
    },
    [pushSnapshot]
  );

  const updateEdgeData = useCallback(
    (edgeId: string, patch: Partial<WorkflowEdgeData>) => {
      const currentNodes = latestRef.current.nodes;
      const updated = latestRef.current.edges.map((edge) => {
        if (edge.id !== edgeId) return edge;
        const sourceNode = currentNodes.find((n) => n.id === edge.source);
        const nextData: WorkflowEdgeData = { ...edge.data, ...patch };
        const strokeColor = getEdgeColorForCondition(nextData.condition, sourceNode?.data?.type);
        const nextSourceHandle =
          nextData.condition === 'approved'
            ? 'approved'
            : nextData.condition === 'rejected'
            ? 'rejected'
            : edge.sourceHandle;

        return {
          ...edge,
          sourceHandle: sourceNode?.data?.type === 'approval' ? nextSourceHandle : edge.sourceHandle,
          data: nextData,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 15,
            height: 15,
            color: strokeColor,
          },
          style: { ...edge.style, stroke: strokeColor, strokeWidth: 2.5 },
        };
      });
      latestRef.current.edges = updated;
      setEdges(updated);
      pushSnapshot({ ...latestRef.current, edges: updated });
    },
    [pushSnapshot]
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      if (editDebounceRef.current) {
        clearTimeout(editDebounceRef.current);
        editDebounceRef.current = null;
      }
      const nextNodes = latestRef.current.nodes.filter((n) => n.id !== nodeId);
      const nextEdges = latestRef.current.edges.filter(
        (e) => e.source !== nodeId && e.target !== nodeId
      );
      latestRef.current.nodes = nextNodes;
      latestRef.current.edges = nextEdges;
      setNodes(nextNodes);
      setEdges(nextEdges);
      setSelectedNodeId((prev) => (prev === nodeId ? null : prev));
      pushSnapshot({ ...latestRef.current, nodes: nextNodes, edges: nextEdges });
    },
    [pushSnapshot]
  );

  const deleteEdge = useCallback(
    (edgeId: string) => {
      const nextEdges = latestRef.current.edges.filter((e) => e.id !== edgeId);
      latestRef.current.edges = nextEdges;
      setEdges(nextEdges);
      setSelectedEdgeId((prev) => (prev === edgeId ? null : prev));
      pushSnapshot({ ...latestRef.current, edges: nextEdges });
    },
    [pushSnapshot]
  );

  const addEdge = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;

      const currentEdges = latestRef.current.edges;
      const alreadyExists = currentEdges.some(
        (e) =>
          e.source === connection.source &&
          e.target === connection.target &&
          (e.sourceHandle ?? null) === (connection.sourceHandle ?? null)
      );
      if (alreadyExists) return;

      const sourceNode = latestRef.current.nodes.find((n) => n.id === connection.source);
      const condition: WorkflowEdgeData['condition'] =
        connection.sourceHandle === 'approved'
          ? 'approved'
          : connection.sourceHandle === 'rejected'
          ? 'rejected'
          : 'always';
      const label =
        condition === 'approved' ? 'Approved' : condition === 'rejected' ? 'Rejected' : undefined;
      const strokeColor = getEdgeColorForCondition(condition, sourceNode?.data?.type);

      const updated = rfAddEdge(
        {
          ...connection,
          type: 'custom',
          animated: true,
          data: condition !== 'always' ? { condition, label } : undefined,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 15,
            height: 15,
            color: strokeColor,
          },
          style: { stroke: strokeColor, strokeWidth: 2.5 },
        },
        currentEdges
      );
      latestRef.current.edges = updated;
      setEdges(updated);
      pushSnapshot({ ...latestRef.current, edges: updated });
    },
    [pushSnapshot]
  );

  const spliceNodeOnEdge = useCallback(
    (edgeId: string, nodeType: NodeType) => {
      const currentNodes = latestRef.current.nodes;
      const currentEdges = latestRef.current.edges;
      const targetEdge = currentEdges.find((e) => e.id === edgeId);
      if (!targetEdge) return null;

      const sourceNode = currentNodes.find((n) => n.id === targetEdge.source);
      const targetNode = currentNodes.find((n) => n.id === targetEdge.target);
      if (!sourceNode || !targetNode) return null;

      const newNodeId = generateNodeId(nodeType, currentNodes);
      const midPos = {
        x: Math.round((sourceNode.position.x + targetNode.position.x) / 2),
        y: Math.round((sourceNode.position.y + targetNode.position.y) / 2),
      };

      const insertedNode: WorkflowNode = {
        id: newNodeId,
        type: 'custom',
        position: midPos,
        data: createDefaultNodeData(nodeType),
      };

      const firstEdgeColor = getEdgeColorForCondition(
        targetEdge.data?.condition,
        sourceNode.data.type
      );
      const secondCondition: WorkflowEdgeData['condition'] =
        nodeType === 'approval' ? 'approved' : 'always';
      const secondEdgeColor = getEdgeColorForCondition(secondCondition, nodeType);

      const firstEdge: WorkflowEdge = {
        id: `e-${targetEdge.source}-${newNodeId}-${Date.now().toString(36)}`,
        source: targetEdge.source,
        sourceHandle: targetEdge.sourceHandle,
        target: newNodeId,
        type: 'custom',
        animated: true,
        data: targetEdge.data,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 15,
          height: 15,
          color: firstEdgeColor,
        },
        style: { stroke: firstEdgeColor, strokeWidth: 2.5 },
      };

      const secondEdge: WorkflowEdge = {
        id: `e-${newNodeId}-${targetEdge.target}-${(Date.now() + 1).toString(36)}`,
        source: newNodeId,
        sourceHandle: nodeType === 'approval' ? 'approved' : undefined,
        target: targetEdge.target,
        targetHandle: targetEdge.targetHandle,
        type: 'custom',
        animated: true,
        data:
          secondCondition === 'approved' ? { condition: 'approved', label: 'Approved' } : undefined,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 15,
          height: 15,
          color: secondEdgeColor,
        },
        style: { stroke: secondEdgeColor, strokeWidth: 2.5 },
      };

      const nextNodes = [...currentNodes, insertedNode];
      const nextEdges = [
        ...currentEdges.filter((e) => e.id !== edgeId),
        firstEdge,
        secondEdge,
      ];

      latestRef.current.nodes = nextNodes;
      latestRef.current.edges = nextEdges;
      setNodes(nextNodes);
      setEdges(nextEdges);
      setSelectedNodeId(insertedNode.id);
      setSelectedEdgeId(null);
      pushSnapshot({ ...latestRef.current, nodes: nextNodes, edges: nextEdges });
      return insertedNode;
    },
    [pushSnapshot]
  );

  const clearWorkflow = useCallback(() => {
    if (editDebounceRef.current) {
      clearTimeout(editDebounceRef.current);
      editDebounceRef.current = null;
    }
    latestRef.current.nodes = [];
    latestRef.current.edges = [];
    setNodes([]);
    setEdges([]);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    pushSnapshot({
      workflowName: latestRef.current.workflowName,
      nodes: [],
      edges: [],
    });
  }, [pushSnapshot]);

  const undo = useCallback(() => {
    if (editDebounceRef.current) {
      clearTimeout(editDebounceRef.current);
      editDebounceRef.current = null;
    }
    const prev = historyRef.current;
    if (prev.index <= 0) return;
    const nextIndex = prev.index - 1;
    const target = prev.items[nextIndex];
    const nextHistory = { ...prev, index: nextIndex };
    historyRef.current = nextHistory;
    latestRef.current = {
      workflowName: target.workflowName,
      nodes: target.nodes,
      edges: target.edges,
    };
    setHistoryState(nextHistory);
    setWorkflowNameState(target.workflowName);
    setNodes(target.nodes);
    setEdges(target.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, []);

  const redo = useCallback(() => {
    if (editDebounceRef.current) {
      clearTimeout(editDebounceRef.current);
      editDebounceRef.current = null;
    }
    const prev = historyRef.current;
    if (prev.index >= prev.items.length - 1) return;
    const nextIndex = prev.index + 1;
    const target = prev.items[nextIndex];
    const nextHistory = { ...prev, index: nextIndex };
    historyRef.current = nextHistory;
    latestRef.current = {
      workflowName: target.workflowName,
      nodes: target.nodes,
      edges: target.edges,
    };
    setHistoryState(nextHistory);
    setWorkflowNameState(target.workflowName);
    setNodes(target.nodes);
    setEdges(target.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, []);

  const importWorkflow = useCallback(
    (data: { name?: string; nodes: WorkflowNode[]; edges: WorkflowEdge[] }) => {
      if (editDebounceRef.current) {
        clearTimeout(editDebounceRef.current);
        editDebounceRef.current = null;
      }
      const nextName = data.name?.trim() || 'Imported HR Workflow';
      const normalizedEdges = data.edges.map((e) => ({
        ...e,
        type: e.type === 'smoothstep' || !e.type ? 'custom' : e.type,
      }));
      latestRef.current = {
        workflowName: nextName,
        nodes: data.nodes,
        edges: normalizedEdges,
      };
      setWorkflowNameState(nextName);
      setNodes(data.nodes);
      setEdges(normalizedEdges);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      pushSnapshot({
        workflowName: nextName,
        nodes: data.nodes,
        edges: normalizedEdges,
      });
    },
    [pushSnapshot]
  );

  const addNodeFromTemplate = useCallback(
    (template: WorkflowNode) => {
      const currentNodes = latestRef.current.nodes;
      const id = generateNodeId(template.data.type, currentNodes);
      const hasPos = template.position.x !== 0 || template.position.y !== 0;
      const pos = hasPos
        ? template.position
        : { x: 320 + (currentNodes.length % 3) * 40, y: 120 + currentNodes.length * 70 };
      const created: WorkflowNode = {
        ...structuredClone(template),
        id,
        position: pos,
      };
      const updated = [...currentNodes, created];
      latestRef.current.nodes = updated;
      setNodes(updated);
      setSelectedNodeId(created.id);
      setSelectedEdgeId(null);
      pushSnapshot({ ...latestRef.current, nodes: updated });
      return created;
    },
    [pushSnapshot]
  );

  const loadWorkflowTemplate = useCallback(
    (templateNodes: WorkflowNode[], templateEdges: WorkflowEdge[], templateName?: string) => {
      if (editDebounceRef.current) {
        clearTimeout(editDebounceRef.current);
        editDebounceRef.current = null;
      }
      const clonedNodes = structuredClone(templateNodes);
      const clonedEdges = structuredClone(templateEdges);
      const nextName = templateName || latestRef.current.workflowName;
      latestRef.current = {
        workflowName: nextName,
        nodes: clonedNodes,
        edges: clonedEdges,
      };
      setWorkflowNameState(nextName);
      setNodes(clonedNodes);
      setEdges(clonedEdges);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      pushSnapshot({
        workflowName: nextName,
        nodes: clonedNodes,
        edges: clonedEdges,
      });
    },
    [pushSnapshot]
  );

  // Multi-workflow workspace actions
  const switchWorkflow = useCallback(
    (targetId: string) => {
      const target = library[targetId];
      if (!target || targetId === activeWorkflowId) return;
      const now = new Date().toISOString();
      const outgoing = {
        id: activeWorkflowId,
        name: latestRef.current.workflowName,
        nodes: latestRef.current.nodes,
        edges: latestRef.current.edges,
        updatedAt: now,
      };
      const snapshot = {
        workflowName: target.name,
        nodes: target.nodes,
        edges: target.edges,
      };
      latestRef.current = snapshot;
      setLibrary((prev) => ({
        ...prev,
        [activeWorkflowId]: outgoing,
      }));
      setActiveWorkflowId(target.id);
      setWorkflowNameState(target.name);
      setNodes(target.nodes);
      setEdges(target.edges);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      resetHistoryTo(snapshot);
    },
    [library, activeWorkflowId, resetHistoryTo]
  );

  const createNewWorkflow = useCallback(
    (name = 'Untitled HR Workflow') => {
      const newId = createWorkflowId();
      const now = new Date().toISOString();
      const outgoing: StoredWorkflow = {
        id: activeWorkflowId,
        name: latestRef.current.workflowName,
        nodes: latestRef.current.nodes,
        edges: latestRef.current.edges,
        updatedAt: now,
      };
      const fresh: StoredWorkflow = {
        id: newId,
        name,
        nodes: [],
        edges: [],
        updatedAt: now,
      };
      const snapshot = { workflowName: name, nodes: [], edges: [] };
      latestRef.current = snapshot;
      setLibrary((prev) => ({
        ...prev,
        [activeWorkflowId]: outgoing,
        [newId]: fresh,
      }));
      setActiveWorkflowId(newId);
      setWorkflowNameState(name);
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      resetHistoryTo(snapshot);
      return newId;
    },
    [activeWorkflowId, resetHistoryTo]
  );

  const duplicateCurrentWorkflow = useCallback(() => {
    const newId = createWorkflowId();
    const now = new Date().toISOString();
    const outgoing: StoredWorkflow = {
      id: activeWorkflowId,
      name: latestRef.current.workflowName,
      nodes: latestRef.current.nodes,
      edges: latestRef.current.edges,
      updatedAt: now,
    };
    const copyName = `${latestRef.current.workflowName} (Copy)`;
    const clonedNodes = structuredClone(latestRef.current.nodes);
    const clonedEdges = structuredClone(latestRef.current.edges);
    const copy: StoredWorkflow = {
      id: newId,
      name: copyName,
      nodes: clonedNodes,
      edges: clonedEdges,
      updatedAt: now,
    };
    const snapshot = { workflowName: copyName, nodes: clonedNodes, edges: clonedEdges };
    latestRef.current = snapshot;
    setLibrary((prev) => ({
      ...prev,
      [activeWorkflowId]: outgoing,
      [newId]: copy,
    }));
    setActiveWorkflowId(newId);
    setWorkflowNameState(copyName);
    setNodes(clonedNodes);
    setEdges(clonedEdges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    resetHistoryTo(snapshot);
    return newId;
  }, [activeWorkflowId, resetHistoryTo]);

  const deleteSavedWorkflow = useCallback(
    (targetId: string) => {
      const ids = Object.keys(library);
      if (ids.length <= 1) return false;

      const nextLib = { ...library };
      delete nextLib[targetId];
      setLibrary(nextLib);

      if (targetId === activeWorkflowId) {
        const nextActive = Object.values(nextLib).sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt)
        )[0];
        setActiveWorkflowId(nextActive.id);
        setWorkflowNameState(nextActive.name);
        setNodes(nextActive.nodes);
        setEdges(nextActive.edges);
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        const snapshot = {
          workflowName: nextActive.name,
          nodes: nextActive.nodes,
          edges: nextActive.edges,
        };
        latestRef.current = snapshot;
        resetHistoryTo(snapshot);
      }
      return true;
    },
    [library, activeWorkflowId, resetHistoryTo]
  );

  return {
    activeWorkflowId,
    savedWorkflows,
    workflowName,
    setWorkflowName,
    nodes,
    edges,
    selectedNode,
    selectedNodeId,
    selectedEdge,
    selectedEdgeId,
    setNodes,
    setEdges,
    setSelectedNode,
    setSelectedNodeId,
    selectEdge,
    onNodesChange,
    onEdgesChange,
    addNode,
    pasteNode,
    duplicateNode,
    updateNodeData,
    updateEdgeData,
    deleteNode,
    deleteEdge,
    addEdge,
    spliceNodeOnEdge,
    clearWorkflow,
    undo,
    redo,
    canUndo: historyState.index > 0,
    canRedo: historyState.index < historyState.items.length - 1,
    importWorkflow,
    addNodeFromTemplate,
    loadWorkflowTemplate,
    saveToHistory,
    switchWorkflow,
    createNewWorkflow,
    duplicateCurrentWorkflow,
    deleteSavedWorkflow,
  };
}

function createDefaultNodeData(type: NodeType): WorkflowNodeData {
  switch (type) {
    case 'start':
      return {
        type: 'start',
        label: 'Workflow Start',
        title: 'Workflow Start',
      };
    case 'task':
      return {
        type: 'task',
        label: 'New Task',
        title: 'New Task',
      };
    case 'approval':
      return {
        type: 'approval',
        label: 'Manager Approval',
        title: 'Manager Approval',
        approverRole: 'Manager',
      };
    case 'automated':
      return {
        type: 'automated',
        label: 'New Automation',
        title: 'New Automation',
      };
    case 'end':
      return {
        type: 'end',
        label: 'Workflow Complete',
        endMessage: 'Workflow Complete',
        summaryFlag: true,
      };
  }
}
