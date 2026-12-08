# Technical Architecture Documentation

## System Overview

HR Workflow Studio is a client-side React 19 + TypeScript + Vite visual workflow builder powered by React Flow (`@xyflow/react`). It provides multi-workflow local workspace persistence, conditional approval routing, real-time graph validation, and interactive dry-run simulation.

## Core Technologies

- **React 19** + **TypeScript 5.9**
- **React Flow (`@xyflow/react` v12)**: Interactive canvas, custom nodes, and custom edges (`BaseEdge` + `EdgeLabelRenderer`)
- **Vite 7**: Bundling with manual vendor chunking (`react-vendor`, `xyflow-vendor`, `icons-vendor`) and lazy-loaded panels/modals
- **Lucide React**: Iconography
- **Vitest 4 + React Testing Library**: Unit and integration testing

## Component Hierarchy

```text
App
└── WorkflowCanvas (Workspace Coordinator)
    ├── StudioHeader (Title, Multi-Workflow Switcher, Undo/Redo, Layout, Health Pill, Actions)
    ├── NodeSidebar (Searchable Nodes / Snippets / Templates Palette)
    ├── ReactFlow (Canvas)
    │   ├── CustomNode (Memoized Node Card + Dual Approval Handles)
    │   ├── WorkflowEdgeComponent (Condition Pills + Inline Splice '+' & Delete)
    │   └── EmptyCanvasState (Quick-Start Blueprints)
    ├── StudioDrawer (Docked Right Drawer)
    │   ├── NodeEditPanel / EdgeEditPanel (Inspect Tab)
    │   ├── SimulationPanel (Lazy-Loaded Simulate Tab)
    │   └── ValidationPanel (Issues Tab)
    ├── CommandPaletteModal / ExportModal / ConfirmModal (Lazy-Loaded Modals)
    └── ToastContainer (Non-blocking Notifications)
```

## State Management (`useWorkflowState`)

- **Multi-Workflow Library**: Persists named workflow drafts in `localStorage` (`hr-workflow-studio:library:v1` and `hr-workflow-studio:active:v1`, with migration from legacy `hr-workflow-studio:v1`).
- **Derived Selection**: Tracks `selectedNodeId` and `selectedEdgeId` so inspector forms always reflect the latest state without stale snapshots.
- **Discrete History Stack**: Stores up to 50 snapshots committed on semantic mutations (add, duplicate, paste, delete, connect, edge splice, auto-layout, import, template load, drag-stop, and debounced text edits).
- **Atomic Edge Splicing**: `spliceNodeOnEdge(edgeId, nodeType)` inserts a new node at the midpoint and rewires both halves in one undoable snapshot.

## Runtime Overlay Context (`WorkflowRuntimeContext`)

To keep exported workflow JSON pure and free of transient UI flags, runtime overlays (`validationByNodeId`, `simulationStatusByNodeId`, `isSimulating`, quick node/edge actions) are delivered via `WorkflowRuntimeContext` (`src/context/workflowRuntimeStore.ts`).

## Graph Algorithms & Simulation

- **Validation (`src/utils/workflowValidation.ts`)**:
  - DFS cycle detection (`O(V + E)`)
  - BFS reachability from the Start node
  - Self-loop rejection, Start/End connectivity rules, past-due-date task warnings, and missing automation parameter warnings
- **Auto-Layout (`src/utils/autoLayout.ts`)**:
  - `computeAutoLayoutPositions` computes topological levels via cycle-guarded BFS and centers horizontal levels, placing disconnected nodes cleanly below the main graph.
- **Simulation Engine (`src/api/workflowApi.ts`)**:
  - Evaluates `approval` nodes using per-node overrides (`auto | approved | rejected | timeout`), `autoApproveThreshold` vs `requestAmount`, and scenario mode (`happy_path | approval_timeout | realistic`).
  - Routes downstream edges conditionally (`approved` vs `rejected` handles/conditions) and interpolates `{{variable}}` placeholders inside automated action payloads.
