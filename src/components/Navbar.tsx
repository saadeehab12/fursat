import React from 'react';
import { useTheme } from '../themes';

type NavbarProps = {
  activeScreen: 'landing' | 'create' | 'demo' | 'plan' | 'not_found';
  onNavigate: (hash: string) => void;
  onScrollSection: (sectionId: string) => void;
};

export function Navbar({
  activeScreen,
  onNavigate,
  onScrollSection,
}: NavbarProps) {
  const { theme } = useTheme();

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

  return (
    <header className="site-header">
      <div className="top-band" aria-hidden="true" />
      <div className="site-header-inner">
        <button
          type="button"
          className="wordmark-btn"
          onClick={() => onNavigate('#/')}
          aria-label="Fursat home"
        >
          {renderWordmark()}
        </button>

        <nav className="site-nav" aria-label="Primary navigation">
          <button
            type="button"
            className="nav-link"
            aria-current={activeScreen === 'landing' ? 'page' : undefined}
            onClick={() => onNavigate('#/')}
          >
            Home
          </button>
          <button
            type="button"
            className="nav-link"
            onClick={() => onScrollSection('how-it-works')}
          >
            How It Works
          </button>
          <button
            type="button"
            className="nav-link"
            aria-current={activeScreen === 'demo' ? 'page' : undefined}
            onClick={() => onNavigate('#/demo')}
          >
            Live Demo
          </button>
          <button
            type="button"
            className="nav-link"
            onClick={() => onScrollSection('faq')}
          >
            FAQ
          </button>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="nav-mobile-demo"
            onClick={() => onNavigate('#/demo')}
          >
            Demo
          </button>
          <button
            type="button"
            className="nav-cta"
            onClick={() => onNavigate('#/create')}
          >
            Make a Plan
          </button>
        </div>
      </div>
    </header>
  );
}
