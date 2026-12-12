import React from 'react';
import { useTheme } from '../themes';
import { ClockIcon } from './Icons';

type HeaderProps = {
  step: 0 | 1 | 2;
  planTitle?: string;
  onHome?: () => void;
};

export function Header({ step, planTitle, onHome }: HeaderProps) {
  const { theme, config } = useTheme();

  const renderWordmark = () => {
    if (theme === 'a') {
      return (
        <>
          <span className="wordmark-a-en">Fursat</span>
          <span className="wordmark-a-ur" lang="ur" dir="rtl">
            فرصت
          </span>
        </>
      );
    }
    if (theme === 'b') {
      return <span className="wordmark-b">fursat</span>;
    }
    if (theme === 'c') {
      return (
        <span className="wordmark-c">
          <span className="wordmark-c-mark" aria-hidden="true">
            <span className="wordmark-c-dot" />
          </span>
          <span>fursat</span>
        </span>
      );
    }
    return (
      <span className="wordmark-d">
        <span className="wordmark-d-mark" aria-hidden="true">
          <ClockIcon size={18} />
        </span>
        <span>Fursat</span>
      </span>
    );
  };

  const renderStepIndicator = () => {
    if (step === 0) {
      if (config.stepStyle === 'sticker') {
        return <span className="step-sticker">no sign-up</span>;
      }
      if (config.stepStyle === 'mono') {
        return <span className="step-mono">NEW PLAN</span>;
      }
      if (config.stepStyle === 'bars') {
        return (
          <span className="step-bars" aria-label="Create plan">
            <span className="step-bar is-active" />
            <span className="step-bar" />
          </span>
        );
      }
      return <span className="step-text">No sign-up</span>;
    }

    if (config.stepStyle === 'text') {
      return <span className="step-text">Step {step} of 2</span>;
    }

    if (config.stepStyle === 'sticker') {
      if (step === 1) {
        return <span className="step-sticker">no sign-up</span>;
      }
      const label = planTitle ? `${planTitle} · 2 of 2` : '2 of 2';
      return <span className="step-sticker step-sticker-flat">{label}</span>;
    }

    if (config.stepStyle === 'mono') {
      return <span className="step-mono">{step === 1 ? '01 / 02' : '02 / 02'}</span>;
    }

    return (
      <span className="step-bars" aria-label={`Step ${step} of 2`}>
        <span className={`step-bar ${step >= 1 ? 'is-active' : ''}`} />
        <span className={`step-bar ${step === 2 ? 'is-active' : ''}`} />
      </span>
    );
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
