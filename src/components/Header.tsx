import React from 'react';
import { useTheme } from '../themes';

type HeaderProps = {
  step: 0 | 1 | 2;
  planTitle?: string;
  onHome?: () => void;
};

export function Header({ step, planTitle, onHome }: HeaderProps) {
  const { theme, config } = useTheme();

  const renderWordmark = () => {
    if (theme === 'b') {
      return <span className="wordmark-b">fursat</span>;
    }
    return (
      <>
        <span className="wordmark-a-en">Fursat</span>
        <span className="wordmark-a-ur" lang="ur" dir="rtl">
          فرصت
        </span>
      </>
    );
  };

  const renderStepIndicator = () => {
    if (config.stepStyle === 'sticker') {
      if (step === 2) {
        const label = planTitle ? `${planTitle} · 2 of 2` : '2 of 2';
        return <span className="step-sticker step-sticker-flat">{label}</span>;
      }
      return <span className="step-sticker">no sign-up</span>;
    }

    if (step === 0) {
      return <span className="step-text">No sign-up</span>;
    }
    return <span className="step-text">Step {step} of 2</span>;
  };

  return (
    <header className="app-header">
      <button
        type="button"
        className="wordmark-btn"
        onClick={onHome}
        aria-label="Fursat home, create a new plan"
      >
        {renderWordmark()}
      </button>
      {renderStepIndicator()}
    </header>
  );
}
