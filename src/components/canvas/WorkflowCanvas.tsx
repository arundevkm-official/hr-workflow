import { useCallback, useRef, useState, useEffect, useMemo, lazy, Suspense } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  MarkerType,
  ConnectionLineType,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import CustomNode from '../nodes/CustomNode';
import WorkflowEdgeComponent from './WorkflowEdge';
import StudioHeader from '../header/StudioHeader';
import NodeSidebar from '../sidebar/NodeSidebar';
import StudioDrawer, { type DrawerTab } from '../panels/StudioDrawer';
import EmptyCanvasState from './EmptyCanvasState';
import ToastContainer, { type ToastItem, type ToastType } from '../ui/ToastContainer';
import type {
  NodeType,
  WorkflowNode,
  WorkflowEdge,
  NodeSimulationStatus,
} from '../../types/workflow.types';
import { useWorkflowState, getEdgeColorForNodeType } from '../../hooks/useWorkflowState';
import {
  validateWorkflow,
  getNodeValidationMap,
  exportWorkflow as serializeWorkflow,
} from '../../utils/workflowValidation';
import { computeAutoLayoutPositions } from '../../utils/autoLayout';
import { validateFileSize, validateWorkflowJSON } from '../../utils/security';
import { workflowTemplates } from '../../data/workflowTemplates';
import { nodeTemplates } from '../../data/nodeTemplates';
import { WorkflowRuntimeProvider } from '../../context/WorkflowRuntimeContext';
import './WorkflowCanvas.css';

const ExportModal = lazy(() => import('../modals/ExportModal'));
const ConfirmModal = lazy(() => import('../modals/ConfirmModal'));
const CommandPaletteModal = lazy(() => import('../modals/CommandPaletteModal'));

const nodeTypes: NodeTypes = {
  custom: CustomNode,
};

const edgeTypes: EdgeTypes = {
  custom: WorkflowEdgeComponent,
};

type PendingConfirm =
  | { kind: 'clear' }
  | { kind: 'load_template'; templateId: string; templateName: string };

export default function WorkflowCanvas() {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance<WorkflowNode, WorkflowEdge> | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 820 : true
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('inspect');
  const [showExportModal, setShowExportModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [clipboardNode, setClipboardNode] = useState<WorkflowNode | null>(null);

  const [simStatusByNodeId, setSimStatusByNodeId] = useState<
    Record<string, NodeSimulationStatus>
  >({});
  const [isSimulating, setIsSimulating] = useState(false);

  const {
    activeWorkflowId,
    savedWorkflows,
    workflowName,
    setWorkflowName,
    nodes,
    edges,
    selectedNode,
    selectedEdge,
    setNodes,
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
    canUndo,
    canRedo,
    importWorkflow,
    addNodeFromTemplate,
    loadWorkflowTemplate,
    saveToHistory,
    switchWorkflow,
    createNewWorkflow,
    duplicateCurrentWorkflow,
    deleteSavedWorkflow,
  } = useWorkflowState();

  const openDrawerResponsive = useCallback((tab: DrawerTab) => {
    if (typeof window !== 'undefined' && window.innerWidth < 960) {
      setSidebarOpen(false);
    }
    setDrawerTab(tab);
    setDrawerOpen(true);
  }, []);

  const pushToast = useCallback((type: ToastType, title: string, message?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const validation = useMemo(() => validateWorkflow(nodes, edges), [nodes, edges]);
  const validationByNodeId = useMemo(
    () => getNodeValidationMap(validation.errors),
    [validation.errors]
  );

  const errorCount = validation.errors.filter((e) => e.severity === 'error').length;
  const warningCount = validation.errors.filter((e) => e.severity === 'warning').length;

  const getViewportCenterPosition = useCallback(
    (offsetIndex = 0) => {
      const bounds = reactFlowWrapper.current?.getBoundingClientRect();
      if (bounds && reactFlowInstance) {
        const center = reactFlowInstance.screenToFlowPosition({
          x: bounds.left + bounds.width / 2,
          y: bounds.top + bounds.height / 2,
        });
        const spread = (offsetIndex % 5) * 28 - 56;
        return { x: Math.round(center.x - 132 + spread), y: Math.round(center.y - 50 + spread) };
      }
      return { x: 260 + offsetIndex * 32, y: 120 + offsetIndex * 40 };
    },
    [reactFlowInstance]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (connection.source === connection.target) {
        pushToast('warning', 'Invalid connection', 'A node cannot connect directly to itself.');
        return;
      }
      addEdge(connection);
    },
    [addEdge, pushToast]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: WorkflowNode) => {
      setSelectedNode(node);
      openDrawerResponsive('inspect');
    },
    [setSelectedNode, openDrawerResponsive]
  );

  const onEdgeClick = useCallback(
    (_: React.MouseEvent, edge: WorkflowEdge) => {
      selectEdge(edge.id);
      openDrawerResponsive('inspect');
    },
    [selectEdge, openDrawerResponsive]
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    selectEdge(null);
  }, [setSelectedNode, selectEdge]);

  const handleAddNode = useCallback(
    (type: NodeType) => {
      const pos = getViewportCenterPosition(nodes.length);
      addNode(type, pos);
      openDrawerResponsive('inspect');
    },
    [addNode, getViewportCenterPosition, nodes.length, openDrawerResponsive]
  );

  const handleAddTemplateNode = useCallback(
    (template: WorkflowNode) => {
      const pos = getViewportCenterPosition(nodes.length);
      addNodeFromTemplate({ ...template, position: pos });
      openDrawerResponsive('inspect');
    },
    [addNodeFromTemplate, getViewportCenterPosition, nodes.length, openDrawerResponsive]
  );

  const applyTemplateById = useCallback(
    (templateId: string) => {
      const template = workflowTemplates.find((w) => w.id === templateId);
      if (!template) return;
      loadWorkflowTemplate(template.nodes, template.edges, template.name);
      setSimStatusByNodeId({});
      setIsSimulating(false);
      pushToast('success', `Loaded "${template.name}" blueprint`);
      setTimeout(() => {
        reactFlowInstance?.fitView({ padding: 0.2, duration: 400 });
      }, 60);
    },
    [loadWorkflowTemplate, pushToast, reactFlowInstance]
  );

  const handleRequestLoadWorkflow = useCallback(
    (templateId: string) => {
      const template = workflowTemplates.find((w) => w.id === templateId);
      if (!template) return;
      if (nodes.length > 0) {
        setPendingConfirm({
          kind: 'load_template',
          templateId: template.id,
          templateName: template.name,
        });
      } else {
        applyTemplateById(template.id);
      }
    },
    [nodes.length, applyTemplateById]
  );

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (!type || !reactFlowInstance) return;

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      if (type === 'template') {
        const templateId = event.dataTransfer.getData('templateId');
        const template = nodeTemplates.find((t) => t.id === templateId);
        if (template) {
          addNodeFromTemplate({ ...template, position });
          openDrawerResponsive('inspect');
        }
      } else if (type === 'workflow') {
        const workflowId = event.dataTransfer.getData('workflowId');
        handleRequestLoadWorkflow(workflowId);
      } else {
        addNode(type as NodeType, position);
        openDrawerResponsive('inspect');
      }
    },
    [reactFlowInstance, addNodeFromTemplate, handleRequestLoadWorkflow, addNode, openDrawerResponsive]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleExportConfirm = useCallback(
    (filename: string) => {
      const dataStr = serializeWorkflow(nodes, edges, workflowName);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setShowExportModal(false);
      pushToast('success', 'Workflow exported', `Saved as ${filename}`);
    },
    [nodes, edges, workflowName, pushToast]
  );

  const handleImport = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result;
        if (typeof result !== 'string') {
          pushToast('error', 'Import failed', 'Unable to read file contents.');
          return;
        }

        if (!validateFileSize(result, 5)) {
          pushToast('error', 'File too large', 'Maximum allowed workflow file size is 5 MB.');
          return;
        }

        try {
          const parsed = JSON.parse(result);
          if (!validateWorkflowJSON(parsed)) {
            pushToast(
              'error',
              'Invalid workflow JSON',
              'Ensure the file contains valid nodes (<= 1,000) and edges (<= 2,000).'
            );
            return;
          }

          importWorkflow({
            name: typeof parsed.name === 'string' ? parsed.name : file.name.replace(/\.json$/i, ''),
            nodes: parsed.nodes,
            edges: parsed.edges,
          });
          setSimStatusByNodeId({});
          setIsSimulating(false);
          pushToast(
            'success',
            'Workflow imported',
            `Loaded ${parsed.nodes.length} nodes and ${parsed.edges.length} connections.`
          );
          setTimeout(() => {
            reactFlowInstance?.fitView({ padding: 0.2, duration: 400 });
          }, 60);
        } catch {
          pushToast('error', 'Invalid JSON format', 'Could not parse the selected file.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, [importWorkflow, pushToast, reactFlowInstance]);

  const handleAutoLayout = useCallback(() => {
    if (nodes.length === 0) return;

    const endPositions = computeAutoLayoutPositions(nodes, edges);
    const startPositions = new Map(nodes.map((n) => [n.id, { ...n.position }]));
    const startTime = performance.now();
    const duration = 420;

    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      setNodes((currentNodes) =>
        currentNodes.map((n) => {
          const from = startPositions.get(n.id);
          const to = endPositions.get(n.id);
          if (!from || !to) return n;
          return {
            ...n,
            position: {
              x: from.x + (to.x - from.x) * eased,
              y: from.y + (to.y - from.y) * eased,
            },
          };
        })
      );

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        saveToHistory();
        reactFlowInstance?.fitView({ padding: 0.2, duration: 300 });
      }
    };

    requestAnimationFrame(animate);
  }, [nodes, edges, setNodes, saveToHistory, reactFlowInstance]);

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      const targetNode = nodes.find((n) => n.id === nodeId);
      if (targetNode && reactFlowInstance) {
        reactFlowInstance.fitView({
          nodes: [targetNode],
          duration: 350,
          maxZoom: 1.15,
          padding: 0.45,
        });
      }
    },
    [nodes, reactFlowInstance, setSelectedNodeId]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (event.key === 'Escape') {
        if (showCommandPalette) {
          setShowCommandPalette(false);
        } else if (showExportModal) {
          setShowExportModal(false);
        } else if (pendingConfirm) {
          setPendingConfirm(null);
        } else if (drawerOpen) {
          setDrawerOpen(false);
          setSelectedNode(null);
          selectEdge(null);
        }
        return;
      }

      const mod = event.ctrlKey || event.metaKey;
      const keyLower = event.key.toLowerCase();

      if (mod && keyLower === 'k') {
        event.preventDefault();
        setShowCommandPalette((o) => !o);
        return;
      }

      if (mod && keyLower === 's') {
        event.preventDefault();
        if (nodes.length > 0) setShowExportModal(true);
        return;
      }

      if (isEditable) return;

      if (mod && keyLower === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (mod && (keyLower === 'y' || (keyLower === 'z' && event.shiftKey))) {
        event.preventDefault();
        redo();
      } else if (mod && keyLower === 'd' && selectedNode) {
        event.preventDefault();
        duplicateNode(selectedNode.id);
        pushToast('info', 'Node duplicated');
      } else if (mod && keyLower === 'c' && selectedNode) {
        setClipboardNode(selectedNode);
        pushToast('info', `Copied "${selectedNode.data.label}"`);
      } else if (mod && keyLower === 'v' && clipboardNode) {
        event.preventDefault();
        pasteNode(clipboardNode);
      }
    };

    window.addEventListener('keydown', handleKeyboard);
    return () => window.removeEventListener('keydown', handleKeyboard);
  }, [
    undo,
    redo,
    showCommandPalette,
    showExportModal,
    pendingConfirm,
    drawerOpen,
    setSelectedNode,
    selectEdge,
    nodes.length,
    selectedNode,
    duplicateNode,
    clipboardNode,
    pasteNode,
    pushToast,
  ]);

  const runtimeValue = useMemo(
    () => ({
      validationByNodeId,
      simulationStatusByNodeId: simStatusByNodeId,
      isSimulating,
      onSelectNode: (id: string) => {
        setSelectedNodeId(id);
        openDrawerResponsive('inspect');
      },
      onDuplicateNode: duplicateNode,
      onDeleteNode: deleteNode,
      onDeleteEdge: deleteEdge,
      onSpliceNodeOnEdge: (edgeId: string, nodeType: NodeType) => {
        const inserted = spliceNodeOnEdge(edgeId, nodeType);
        if (inserted) {
          openDrawerResponsive('inspect');
          pushToast('success', `Inserted ${nodeType} step`);
        }
      },
    }),
    [
      validationByNodeId,
      simStatusByNodeId,
      isSimulating,
      setSelectedNodeId,
      openDrawerResponsive,
      duplicateNode,
      deleteNode,
      deleteEdge,
      spliceNodeOnEdge,
      pushToast,
    ]
  );

  const exportJsonPreview = useMemo(
    () => serializeWorkflow(nodes, edges, workflowName),
    [nodes, edges, workflowName]
  );

  return (
    <div className="studio-shell">
      <StudioHeader
        activeWorkflowId={activeWorkflowId}
        savedWorkflows={savedWorkflows}
        workflowName={workflowName}
        onRenameWorkflow={setWorkflowName}
        onSwitchWorkflow={(id) => {
          switchWorkflow(id);
          setSimStatusByNodeId({});
          setIsSimulating(false);
          setTimeout(() => reactFlowInstance?.fitView({ padding: 0.2, duration: 300 }), 60);
        }}
        onNewWorkflow={() => {
          createNewWorkflow();
          setSimStatusByNodeId({});
          setIsSimulating(false);
          pushToast('info', 'Created new blank workflow');
        }}
        onDuplicateWorkflow={() => {
          duplicateCurrentWorkflow();
          pushToast('success', 'Duplicated workflow draft');
        }}
        onDeleteSavedWorkflow={(id) => {
          if (deleteSavedWorkflow(id)) {
            pushToast('info', 'Deleted workflow draft');
          }
        }}
        nodeCount={nodes.length}
        edgeCount={edges.length}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onAutoLayout={handleAutoLayout}
        onFitView={() => reactFlowInstance?.fitView({ padding: 0.2, duration: 350 })}
        onOpenCommandPalette={() => setShowCommandPalette(true)}
        onImport={handleImport}
        onExport={() => setShowExportModal(true)}
        onClear={() => setPendingConfirm({ kind: 'clear' })}
        onToggleSimulation={() => {
          if (drawerOpen && drawerTab === 'simulate') {
            setDrawerOpen(false);
          } else {
            openDrawerResponsive('simulate');
          }
        }}
        simulationOpen={drawerOpen && drawerTab === 'simulate'}
        errorCount={errorCount}
        warningCount={warningCount}
        onOpenIssues={() => openDrawerResponsive('issues')}
      />

      <div className="studio-workspace">
        <NodeSidebar
          isOpen={sidebarOpen}
          onAddNode={handleAddNode}
          onAddTemplate={handleAddTemplateNode}
          onLoadWorkflow={handleRequestLoadWorkflow}
        />

        <main className="workflow-canvas" ref={reactFlowWrapper}>
          <WorkflowRuntimeProvider value={runtimeValue}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeDragStop={() => saveToHistory()}
              onConnect={onConnect}
              onNodeClick={onNodeClick}
              onEdgeClick={onEdgeClick}
              onPaneClick={onPaneClick}
              onInit={setReactFlowInstance}
              onDrop={onDrop}
              onDragOver={onDragOver}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
              proOptions={{ hideAttribution: true }}
              connectionLineStyle={{
                stroke: '#2563eb',
                strokeWidth: 2.5,
                strokeDasharray: '5,5',
              }}
              connectionLineType={ConnectionLineType.SmoothStep}
              defaultEdgeOptions={{
                type: 'custom',
                animated: true,
                markerEnd: {
                  type: MarkerType.ArrowClosed,
                  width: 15,
                  height: 15,
                  color: '#64748b',
                },
                style: {
                  stroke: '#64748b',
                  strokeWidth: 2.5,
                },
              }}
              deleteKeyCode={['Backspace', 'Delete']}
              multiSelectionKeyCode="Shift"
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1.25}
                color="#cbd5e1"
              />
              <Controls showInteractive={false} />
              {nodes.length > 0 && (
                <MiniMap
                  position="bottom-right"
                  pannable
                  zoomable
                  nodeColor={(node) => getEdgeColorForNodeType((node as WorkflowNode).data?.type)}
                />
              )}
            </ReactFlow>
          </WorkflowRuntimeProvider>

          {nodes.length === 0 && (
            <EmptyCanvasState
              onStartFromScratch={() => handleAddNode('start')}
              onLoadTemplate={applyTemplateById}
              onImport={handleImport}
            />
          )}
        </main>

        <StudioDrawer
          isOpen={drawerOpen}
          activeTab={drawerTab}
          onTabChange={setDrawerTab}
          onClose={() => {
            setDrawerOpen(false);
            setSelectedNode(null);
            selectEdge(null);
            setSimStatusByNodeId({});
            setIsSimulating(false);
          }}
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          nodes={nodes}
          edges={edges}
          validationErrors={validation.errors}
          onUpdateNode={updateNodeData}
          onUpdateEdge={updateEdgeData}
          onCommitHistory={saveToHistory}
          onDuplicateNode={duplicateNode}
          onDeleteNode={deleteNode}
          onDeleteEdge={deleteEdge}
          onSimulationStateChange={(map, running) => {
            setSimStatusByNodeId(map);
            setIsSimulating(running);
          }}
          onFocusNode={(id) => {
            handleFocusNode(id);
            openDrawerResponsive('inspect');
          }}
        />
      </div>

      <Suspense fallback={null}>
        {showExportModal && (
          <ExportModal
            defaultName={workflowName}
            nodeCount={nodes.length}
            edgeCount={edges.length}
            jsonPreview={exportJsonPreview}
            onConfirm={handleExportConfirm}
            onCancel={() => setShowExportModal(false)}
          />
        )}

        {pendingConfirm?.kind === 'clear' && (
          <ConfirmModal
            title="Clear workflow canvas?"
            description={`This removes all ${nodes.length} nodes and ${edges.length} connections from "${workflowName}". You can still undo with Ctrl/Cmd + Z.`}
            confirmLabel="Clear Canvas"
            variant="danger"
            onConfirm={() => {
              clearWorkflow();
              setSimStatusByNodeId({});
              setIsSimulating(false);
              setPendingConfirm(null);
              pushToast('info', 'Canvas cleared', 'Press Ctrl/Cmd + Z to undo if needed.');
            }}
            onCancel={() => setPendingConfirm(null)}
          />
        )}

        {pendingConfirm?.kind === 'load_template' && (
          <ConfirmModal
            title={`Load "${pendingConfirm.templateName}"?`}
            description="Loading a blueprint replaces the nodes currently on your canvas. You can undo afterward with Ctrl/Cmd + Z."
            confirmLabel="Load Blueprint"
            onConfirm={() => {
              const id = pendingConfirm.templateId;
              setPendingConfirm(null);
              applyTemplateById(id);
            }}
            onCancel={() => setPendingConfirm(null)}
          />
        )}

        {showCommandPalette && (
          <CommandPaletteModal
            nodes={nodes}
            canUndo={canUndo}
            canRedo={canRedo}
            onAddNode={handleAddNode}
            onFocusNode={(id) => {
              handleFocusNode(id);
              openDrawerResponsive('inspect');
            }}
            onLoadTemplate={handleRequestLoadWorkflow}
            onAutoLayout={handleAutoLayout}
            onFitView={() => reactFlowInstance?.fitView({ padding: 0.2, duration: 350 })}
            onRunSimulation={() => openDrawerResponsive('simulate')}
            onExport={() => setShowExportModal(true)}
            onUndo={undo}
            onRedo={redo}
            onClose={() => setShowCommandPalette(false)}
          />
        )}
      </Suspense>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
