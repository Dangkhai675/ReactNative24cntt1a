import React, { useRef } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import { CheckCircle, AlertTriangle, Info, X, Bell } from 'lucide-react';

const TOAST_ICONS = {
  success: <CheckCircle className="w-5 h-5 text-emerald-400" />,
  warning: <Bell className="w-5 h-5 text-amber-400" />,
  error: <AlertTriangle className="w-5 h-5 text-red-400" />,
  info: <Info className="w-5 h-5 text-blue-400" />,
};

const TOAST_STYLES = {
  success: 'border-emerald-500/30 bg-emerald-500/10',
  warning: 'border-amber-500/30 bg-amber-500/10',
  error: 'border-red-500/30 bg-red-500/10',
  info: 'border-blue-500/30 bg-blue-500/10',
};

export const ToastContainer = () => {
  const { toasts, dismissToast } = useRestaurant();

  return (
    <div
      className="toast-container fixed top-20 right-4 z-[9999] flex flex-col gap-3 pointer-events-none"
      style={{ maxWidth: 360 }}
      aria-live="polite"
      aria-relevant="additions text"
    >
      {toasts.map(toast => (
        <div
          key={toast.id}
          role="status"
          className={`
            pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border
            glass-dark text-white shadow-2xl
            ${TOAST_STYLES[toast.type] || TOAST_STYLES.info}
            ${toast.exiting ? 'animate-toast-out' : 'animate-toast-in'}
          `}
          style={{ backdropFilter: 'blur(16px)' }}
        >
          <span className="mt-0.5 flex-shrink-0">{TOAST_ICONS[toast.type] || TOAST_ICONS.info}</span>
          <span className="text-sm font-medium leading-snug flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="mt-0.5 flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
