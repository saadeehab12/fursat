import React from 'react';

type PanelProps = {
  children: React.ReactNode;
};

export function Panel({ children }: PanelProps) {
  return (
    <main className="panel">
      <div className="panel-band" aria-hidden="true" />
      {children}
    </main>
  );
}
