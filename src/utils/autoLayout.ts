import type { WorkflowNode, WorkflowEdge } from '../types/workflow.types';

export function computeAutoLayoutPositions(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return positions;

  const levelMap = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  nodes.forEach((n) => adjacency.set(n.id, []));
  edges.forEach((edge) => {
    if (adjacency.has(edge.source)) {
      adjacency.get(edge.source)!.push(edge.target);
    }
  });

  const startNodes = nodes.filter((n) => n.data.type === 'start');
  const connectedRoots = nodes.filter(
    (n) =>
      !edges.some((e) => e.target === n.id) &&
      edges.some((e) => e.source === n.id)
  );
  const seedNodes =
    startNodes.length > 0
      ? startNodes
      : connectedRoots.length > 0
      ? connectedRoots
      : [nodes[0]];

  const queue: string[] = [];
  seedNodes.forEach((n) => {
    levelMap.set(n.id, 0);
    queue.push(n.id);
  });

  let guard = 0;
  const maxSteps = nodes.length * (edges.length + 1) + 50;
  while (queue.length > 0 && guard < maxSteps) {
    guard++;
    const currentId = queue.shift()!;
    const currentLevel = levelMap.get(currentId) ?? 0;
    const children = adjacency.get(currentId) || [];

    children.forEach((childId) => {
      const nextLevel = currentLevel + 1;
      const prevLevel = levelMap.get(childId);
      if (prevLevel === undefined || (nextLevel > prevLevel && nextLevel < nodes.length)) {
        levelMap.set(childId, nextLevel);
        queue.push(childId);
      }
    });
  }

  const maxAssignedLevel = Math.max(0, ...Array.from(levelMap.values()));
  nodes.forEach((n) => {
    if (!levelMap.has(n.id)) {
      levelMap.set(n.id, maxAssignedLevel + 1);
    }
  });

  const levelGroups = new Map<number, string[]>();
  nodes.forEach((node) => {
    const level = levelMap.get(node.id) ?? 0;
    if (!levelGroups.has(level)) levelGroups.set(level, []);
    levelGroups.get(level)!.push(node.id);
  });

  const centerX = 420;
  const startY = 70;
  const verticalSpacing = 195;
  const horizontalSpacing = 325;

  nodes.forEach((node) => {
    const level = levelMap.get(node.id) ?? 0;
    const group = levelGroups.get(level) || [];
    const idx = group.indexOf(node.id);
    const totalWidth = (group.length - 1) * horizontalSpacing;
    const x = centerX - totalWidth / 2 + idx * horizontalSpacing;
    const y = startY + level * verticalSpacing;
    positions.set(node.id, { x, y });
  });

  return positions;
}
