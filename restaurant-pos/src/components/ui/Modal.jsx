import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import IconButton from './IconButton';

export const useModalPresence = isOpen => {
  const [present, setPresent] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setPresent(true);
      return undefined;
    }
    if (!present) return undefined;

    const reducedMotion = document.documentElement.classList.contains('reduce-motion')
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setPresent(false), reducedMotion ? 80 : 180);
    return () => window.clearTimeout(timer);
  }, [isOpen, present]);

  return present;
};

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
  const backdropRef = useRef(null);
  const previousFocusRef = useRef(null);
  const dragStartRef = useRef(null);
  const closeHandlerRef = useRef(onClose);
  const [mounted, setMounted] = useState(isOpen);
  const [visible, setVisible] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  closeHandlerRef.current = onClose;

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setVisible(false);
      const frame = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(frame);
    }

    setVisible(false);
    if (!mounted) return undefined;
    const prefersReducedMotion = document.documentElement.classList.contains('reduce-motion')
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      setMounted(false);
      previousFocusRef.current?.focus?.();
      previousFocusRef.current = null;
    }, prefersReducedMotion ? 80 : 160);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !mounted) return undefined;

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
        closeHandlerRef.current?.();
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
    };
  }, [isOpen, mounted]);

  useEffect(() => () => previousFocusRef.current?.focus?.(), []);

  const handlePointerDown = event => {
    if (event.pointerType === 'mouse' || event.button !== 0) return;
    dragStartRef.current = { y: event.clientY, time: performance.now() };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = event => {
    const start = dragStartRef.current;
    if (!start) return;
    const distance = Math.max(0, event.clientY - start.y);
    const dialog = dialogRef.current;
    if (!dialog || distance === 0) return;
    dialog.style.transition = 'none';
    dialog.style.setProperty('--sheet-drag-offset', `${distance}px`);
    if (backdropRef.current) {
      backdropRef.current.style.opacity = String(Math.max(0.2, 1 - distance / (window.innerHeight * 0.7)));
    }
  };

  const handlePointerUp = event => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;

    const distance = Math.max(0, event.clientY - start.y);
    const velocity = distance / Math.max(1, performance.now() - start.time);
    const dialog = dialogRef.current;
    const shouldClose = distance > window.innerHeight * 0.3 || velocity > 0.65;

    if (shouldClose) {
      dialog?.style.removeProperty('transition');
      dialog?.style.setProperty('--sheet-drag-offset', '0px');
      onClose?.();
      return;
    }

    if (dialog) {
      dialog.style.transition = 'transform 180ms var(--ease-out)';
      dialog.style.setProperty('--sheet-drag-offset', '0px');
      window.setTimeout(() => {
        dialog.style.removeProperty('transition');
        dialog.style.removeProperty('--sheet-drag-offset');
      }, 200);
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = 'opacity 180ms ease-out';
      backdropRef.current.style.removeProperty('opacity');
      window.setTimeout(() => backdropRef.current?.style.removeProperty('transition'), 200);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div
      ref={backdropRef}
      className={`ui-modal-backdrop ${printable ? 'ui-modal-backdrop--print' : ''}`}
      data-state={visible && isOpen ? 'open' : 'closing'}
      onMouseDown={event => {
        if (isOpen && event.target === event.currentTarget) onClose?.();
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
        onTransitionEnd={event => {
          if (event.target === event.currentTarget && !isOpen) {
            setMounted(false);
            previousFocusRef.current?.focus?.();
            previousFocusRef.current = null;
          }
        }}
      >
        <div
          className="ui-modal__handle"
          aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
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
