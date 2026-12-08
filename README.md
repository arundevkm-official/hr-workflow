# HR Workflow Studio

A visual workflow designer built with **React 19**, **TypeScript**, and **React Flow** (`@xyflow/react`) for designing, validating, and simulating HR automation workflows. Build approval routing flows, human task assignments, and automated integration steps with conditional branching and step-by-step execution previews.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![React](https://img.shields.io/badge/React-19.2.0-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178c6)

## ✨ Key Features

### 🎨 Visual Studio Shell
- **Overlap-Free 3-Zone Workspace**:
  - **Studio Header** (`StudioHeader`): Inline-editable workflow name, multi-workflow draft switcher (`localStorage` backed), undo/redo, auto-layout, fit-view, `Cmd/Ctrl + K` command palette, always-visible validation health pill, import/export, and simulation trigger.
  - **Searchable Palette Sidebar** (`NodeSidebar`): Filterable **Nodes**, **Snippets**, and **Templates** tabs with drag-and-drop and click-to-insert.
  - **Docked Contextual Drawer** (`StudioDrawer`): Unified **Inspect**, **Simulate**, and **Issues** tabs with responsive narrow-screen handling.
- **5 Specialized Node Types**:
  - 🟢 **Start Trigger**: Entry point with key-value metadata
  - 🔵 **Human Task**: Assignee, instructions, due date, and custom fields
  - 🟠 **Approval Gate**: Preset or custom approver role, SLA target, auto-approve threshold, and dual **Approved** / **Rejected** bottom handles for conditional branching
  - 🟣 **Automation**: 8 integration actions (`Send Email`, `Generate Document`, `Create IT Ticket`, `Update HRMS`, `Send Slack Notification`, `Assign Training Module`, `Provision System Access`, `Schedule Meeting`) with multiline inputs and `{{variable}}` helper chips
  - 🔴 **End Outcome**: Completion message and summary report toggle

### 🔧 Advanced Capabilities
- **Interactive Conditional Edges (`WorkflowEdge`)**: Color-coded condition pills (`Approved`, `Rejected`, or custom labels), inline midpoint `+` step insertion (splice a new node between two connected nodes), and hover delete controls.
- **Real-Time Validation**: Cycle detection (DFS), self-loop prevention, Start/End structural rules, reachability checks, past-due-date warnings, missing automation parameter warnings, and duplicate-key alerts.
- **Simulation Studio (`SimulationPanel`)**:
  - Deterministic **Happy Path**, **Timeout Test**, and **Realistic** modes
  - Configurable **Test Payload** (`employee_name`, `employee_email`, `employee_id`, `department`, and `requestAmount`) with live `{{variable}}` interpolation
  - Per-approval gate decision overrides (`Auto`, `Force Approve`, `Force Reject`, `Force Timeout`)
  - Interactive **Play / Pause / Step-Forward / Speed (`0.5x`–`2x`)** playback with live canvas node highlights and downloadable/copyable `.txt` summary reports
- **Undo/Redo & Shortcuts**:
  - Up to 50 history states committed cleanly on discrete actions & drag-stop
  - `Cmd/Ctrl + Z` (Undo), `Cmd/Ctrl + Shift + Z` / `Cmd/Ctrl + Y` (Redo), `Cmd/Ctrl + K` (Command Palette), `Cmd/Ctrl + D` (Duplicate Node), `Cmd/Ctrl + C/V` (Copy/Paste Node), `Cmd/Ctrl + S` (Export JSON), `Backspace`/`Delete` (Remove), `Esc` (Close overlays)
- **JSON Import/Export with Validation**: File size check (5 MB max), schema/node-type validation, and size caps (1,000 nodes / 2,000 edges).

## 🚀 Quick Start

```bash
npm ci
npm run dev
```

Open http://localhost:5173/ in your browser.

### Available Scripts

```bash
npm run dev           # Start Vite dev server
npm run build         # TypeScript check + production build with vendor chunks
npm run lint          # Run ESLint
npx vitest run        # Run unit & integration test suite
npm run test:coverage # Generate coverage report
```

## 🏗️ Project Structure

```
src/
├── api/                         # Mock API & automation action catalog
│   ├── mockData.ts
│   ├── workflowApi.ts           # Conditional BFS simulator + variable interpolation
│   └── __tests__/
├── components/
│   ├── canvas/                  # WorkflowCanvas, WorkflowEdge, EmptyCanvasState
│   ├── header/                  # StudioHeader + multi-workflow switcher
│   ├── modals/                  # ExportModal, ConfirmModal, CommandPaletteModal
│   ├── nodes/                   # Memoized CustomNode with dual approval handles
│   ├── panels/                  # StudioDrawer, NodeEditPanel, EdgeEditPanel, SimulationPanel, ValidationPanel
│   ├── sidebar/                 # Searchable NodeSidebar
│   └── ui/                      # ToastContainer
├── context/                     # WorkflowRuntimeContext & store
├── data/                        # nodeTemplates.ts & workflowTemplates.ts
├── hooks/                       # useWorkflowState.ts & useAutomations.ts
├── types/                       # workflow.types.ts & api.types.ts
└── utils/                       # workflowValidation.ts, autoLayout.ts, security.ts
```

## 📚 Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - System architecture, state model, and graph algorithms
- **[SECURITY.md](./SECURITY.md)** - Input sanitization and JSON import validation notes
- **[TESTING.md](./TESTING.md)** - Test setup and coverage instructions
