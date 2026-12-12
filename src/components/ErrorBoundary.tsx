import React from 'react';

type ErrorBoundaryProps = {
  children: React.ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('App error caught by boundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="site-main">
          <section
            className="surface-card"
            style={{ maxWidth: 520, margin: '24px auto' }}
          >
            <p className="kicker">Something went wrong</p>
            <h1 className="display-h2">Could not load this plan</h1>
            <p className="subtitle" style={{ marginTop: 4 }}>
              Please refresh the page or start a fresh group plan.
            </p>
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  window.location.hash = '#/';
                  window.location.reload();
                }}
              >
                Back to Fursat home
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
