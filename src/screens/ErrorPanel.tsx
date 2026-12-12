import React from 'react';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { useTheme } from '../themes';

type ErrorPanelProps = {
  onNewPlan: () => void;
};

export function ErrorPanel({ onNewPlan }: ErrorPanelProps) {
  const { config } = useTheme();

  return (
    <>
      <Header step={0} onHome={onNewPlan} />

      <section>
        <p className="kicker">Broken link</p>
        <h1 className="display-h1" style={{ marginTop: 4 }}>
          This link looks broken
        </h1>
        <p className="subtitle">{config.errorSubtitle}</p>
      </section>

      <div className="panel-footer">
        <Button variant="primary" onClick={onNewPlan}>
          Make a new plan
        </Button>
      </div>
    </>
  );
}
