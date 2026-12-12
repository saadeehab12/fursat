import React, { useEffect } from 'react';

type ToastProps = {
  message: string | null;
  onHide: () => void;
};

export function Toast({ message, onHide }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onHide, 2500);
    return () => window.clearTimeout(timer);
  }, [message, onHide]);

  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {message ? <div className="toast-pill">{message}</div> : null}
    </div>
  );
}
