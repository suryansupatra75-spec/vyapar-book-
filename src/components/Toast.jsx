import React from 'react';

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className={`toast ${toast.type === 'error' ? 'error' : ''}`} role="status">
      {toast.message}
    </div>
  );
}
