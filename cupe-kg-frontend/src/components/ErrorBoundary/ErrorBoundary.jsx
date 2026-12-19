import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Chat Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="chat-error-fallback"
          role="alert"
          style={{
            position: 'fixed',
            right: 'var(--sp-5)',
            bottom: 'var(--sp-5)',
            zIndex: 'var(--z-map-ui)',
            maxWidth: 320,
            padding: 'var(--sp-5)',
            background: 'var(--surface)',
            border: '1px solid var(--rule)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-panel)',
          }}
        >
          <h3 style={{ fontSize: 'var(--fs-18)', marginBottom: 'var(--sp-2)' }}>
            Chat temporarily unavailable
          </h3>
          <p style={{ fontSize: 'var(--fs-14)', color: 'var(--ink-muted)', marginBottom: 'var(--sp-4)' }}>
            Please refresh the page and try again.
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="retry-button ui-btn ui-btn--primary"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
