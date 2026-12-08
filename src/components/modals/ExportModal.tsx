import { useState } from 'react';
import { X, FileJson, Download, Copy, Check } from 'lucide-react';
import { sanitizeFilename } from '../../utils/security';
import './ExportModal.css';

interface ExportModalProps {
  defaultName: string;
  nodeCount: number;
  edgeCount: number;
  jsonPreview: string;
  onConfirm: (filename: string) => void;
  onCancel: () => void;
}

export default function ExportModal({
  defaultName,
  nodeCount,
  edgeCount,
  jsonPreview,
  onConfirm,
  onCancel,
}: ExportModalProps) {
  const [filename, setFilename] = useState(() => sanitizeFilename(defaultName));
  const [copied, setCopied] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeFilename(filename);
    const exportFilename = cleaned.endsWith('.json') ? cleaned : `${cleaned}.json`;
    onConfirm(exportFilename);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel} role="dialog" aria-modal="true" aria-labelledby="export-modal-title">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <FileJson size={18} />
            <h3 id="export-modal-title">Export Workflow JSON</h3>
          </div>
          <button type="button" onClick={onCancel} className="modal-close-btn" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="export-summary-strip tabular-nums">
              <span>{nodeCount} nodes</span>
              <span>·</span>
              <span>{edgeCount} connections</span>
              <span>·</span>
              <span>Schema v1.0</span>
            </div>

            <div className="form-group">
              <label htmlFor="export-filename">Filename</label>
              <div className="filename-input-wrap">
                <input
                  id="export-filename"
                  type="text"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="hr-workflow"
                  autoFocus
                />
                <span className="filename-ext">.json</span>
              </div>
              <small>Download portable JSON or copy directly to your clipboard.</small>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" onClick={handleCopyJson} className="modal-btn cancel">
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied JSON' : 'Copy JSON'}
            </button>
            <div className="modal-footer-right">
              <button type="button" onClick={onCancel} className="modal-btn cancel">
                Cancel
              </button>
              <button type="submit" className="modal-btn primary">
                <Download size={14} />
                Download
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
