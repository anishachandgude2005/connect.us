import { useEffect, useId } from 'react';
import { XIcon } from '../Icons';

const MODAL_VARIANT_CLASS = {
  dialog: { backdrop: 'modal-backdrop', panel: 'modal-panel' },
  // Full height at the right edge, for reading a record's details beside the page.
  drawer: { backdrop: 'modal-backdrop modal-backdrop--drawer', panel: 'modal-panel modal-panel--drawer' },
};

/**
 * `busy` blocks closing while a save or delete is in flight, so the result is never lost.
 * `variant`: 'dialog' (centred) or 'drawer'.
 */
export default function Modal({ title, onClose, busy = false, variant = 'dialog', children }) {
  const titleId = useId();
  const variantClass = MODAL_VARIANT_CLASS[variant];

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return (
    <div className={variantClass.backdrop} onClick={busy ? undefined : onClose}>
      <div
        className={variantClass.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id={titleId}>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Close">
            <XIcon size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
