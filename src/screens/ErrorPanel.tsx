import React from 'react';
import { Button } from '../components/Button';
import { useTheme } from '../themes';

type ErrorPanelProps = {
  onNewPlan: () => void;
  onOpenDemo: () => void;
};

export function ErrorPanel({ onNewPlan, onOpenDemo }: ErrorPanelProps) {
  const { config } = useTheme();

  return (
    <section className="surface-card" style={{ maxWidth: 560, margin: '0 auto' }}>
      <div>
        <p className="kicker">Broken link</p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          This link looks broken
        </h1>
        <p className="subtitle">{config.errorSubtitle}</p>
      </div>

      <div className="hero-cta-row">
        <Button variant="primary" onClick={onNewPlan}>
          Make a new plan
        </Button>
        <Button variant="text" onClick={onOpenDemo}>
          Open Live Demo
        </Button>
      </div>
    </section>
  );
}
