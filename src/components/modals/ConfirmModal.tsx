import { X, AlertTriangle } from 'lucide-react';
import './ExportModal.css';

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  title,
  description,
  confirmLabel,
  variant = 'primary',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <div className="modal-overlay" onClick={onCancel} role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <AlertTriangle size={18} color={variant === 'danger' ? 'var(--status-error)' : 'var(--brand-primary)'} />
            <h3 id="confirm-modal-title">{title}</h3>
          </div>
          <button type="button" onClick={onCancel} className="modal-close-btn" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <p className="confirm-description">{description}</p>
        </div>

        <div className="modal-footer end">
          <button type="button" onClick={onCancel} className="modal-btn cancel">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`modal-btn ${variant === 'danger' ? 'danger' : 'primary'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
