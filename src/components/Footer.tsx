import React from 'react';
import { THEME_CONFIGS, useTheme } from '../themes';
import type { ThemeId } from '../types';

type FooterProps = {
  onNavigate: (hash: string) => void;
};

const THEME_IDS: ThemeId[] = ['a', 'b'];

export function Footer({ onNavigate }: FooterProps) {
  const { theme, setTheme } = useTheme();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-left">
          <p className="footer-note">
            <strong>Fursat</strong> — Zero-backend group scheduling. All times
            are local; made for groups in one city.
          </p>
          <div className="theme-switcher">
            <button
              type="button"
              className="theme-link"
              onClick={() => onNavigate('#/')}
            >
              Home
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="theme-link"
              onClick={() => onNavigate('#/create')}
            >
              Create Plan
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="theme-link"
              onClick={() => onNavigate('#/demo')}
            >
              Live Demo
            </button>
          </div>
        </div>

        <nav className="theme-switcher" aria-label="Theme">
          <span>Theme:</span>
          {THEME_IDS.map((id, idx) => (
            <React.Fragment key={id}>
              {idx > 0 ? <span aria-hidden="true">·</span> : null}
              <button
                type="button"
                className="theme-link"
                aria-current={theme === id ? 'true' : undefined}
                onClick={() => setTheme(id)}
              >
                {THEME_CONFIGS[id].label}
              </button>
            </React.Fragment>
          ))}
        </nav>
      </div>
    </footer>
  );
}
