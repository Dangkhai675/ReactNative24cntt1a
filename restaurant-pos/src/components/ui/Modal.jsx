import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import IconButton from './IconButton';

const Modal = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  width,
  className = '',
  closeLabel = 'Đóng cửa sổ',
  printable = false,
}) => {
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const sheetTouchStartRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const firstFocusable = dialog?.querySelector(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    firstFocusable?.focus();

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        onClose?.();
        return;
      }

      if (event.key !== 'Tab' || !dialog) return;
      const focusable = [...dialog.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )].filter(element => element.getClientRects().length > 0);

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className={`ui-modal-backdrop ${printable ? 'ui-modal-backdrop--print' : ''}`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section
        ref={dialogRef}
        className={`ui-modal ${printable ? 'ui-modal--print' : ''} ${className}`.trim()}
        style={width ? { maxWidth: width } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <div
          className="ui-modal__handle"
          aria-hidden="true"
          onTouchStart={event => {
            sheetTouchStartRef.current = event.touches[0].clientY;
          }}
          onTouchEnd={event => {
            const startY = sheetTouchStartRef.current;
            sheetTouchStartRef.current = null;
            if (startY !== null && event.changedTouches[0].clientY - startY > 72) onClose?.();
          }}
        />
        {(title || description) && (
          <header className={`ui-modal__header ${printable ? 'print:hidden' : ''}`}>
            <div className="min-w-0">
              {title && <h2 id={titleId} className="ui-modal__title">{title}</h2>}
              {description && <p id={descriptionId} className="ui-modal__description">{description}</p>}
            </div>
            <IconButton label={closeLabel} onClick={onClose}>
              <X size={20} aria-hidden="true" />
            </IconButton>
          </header>
        )}
        <div className="ui-modal__body">{children}</div>
        {footer && <footer className="ui-modal__footer">{footer}</footer>}
      </section>
    </div>,
    document.body
  );
};

export default Modal;
