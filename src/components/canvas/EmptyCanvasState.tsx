import { PlayCircle, Upload, ArrowRight, Sparkles } from 'lucide-react';
import { workflowTemplates } from '../../data/workflowTemplates';
import './EmptyCanvasState.css';

interface EmptyCanvasStateProps {
  onStartFromScratch: () => void;
  onLoadTemplate: (templateId: string) => void;
  onImport: () => void;
}

export default function EmptyCanvasState({
  onStartFromScratch,
  onLoadTemplate,
  onImport,
}: EmptyCanvasStateProps) {
  return (
    <div className="empty-canvas-overlay">
      <div className="empty-canvas-card">
        <div className="empty-hero">
          <span className="empty-pill">
            <Sparkles size={12} />
            HR Process Automation Studio
          </span>
          <h2>Design your HR workflow visually</h2>
          <p>
            Start with a pre-built HR blueprint, drop building blocks from the left palette, or
            import an existing workflow JSON.
          </p>
        </div>

        <div className="empty-templates-grid">
          {workflowTemplates.map((template) => (
            <button
              key={template.id}
              type="button"
              className="empty-template-btn"
              onClick={() => onLoadTemplate(template.id)}
            >
              <div className="empty-template-head">
                <span className="empty-template-icon" aria-hidden="true">
                  {template.icon}
                </span>
                <div>
                  <div className="empty-template-title">{template.name}</div>
                  <div className="empty-template-meta tabular-nums">
                    {template.nodes.length} steps · {template.edges.length} connections
                  </div>
                </div>
              </div>
              <p className="empty-template-desc">{template.description}</p>
              <span className="empty-template-link">
                Open blueprint <ArrowRight size={13} />
              </span>
            </button>
          ))}
        </div>

        <div className="empty-actions-row">
          <button type="button" className="empty-action primary" onClick={onStartFromScratch}>
            <PlayCircle size={16} />
            Start from Blank (Add Start Node)
          </button>
          <button type="button" className="empty-action secondary" onClick={onImport}>
            <Upload size={15} />
            Import Workflow JSON
          </button>
        </div>
      </div>
    </div>
  );
}
