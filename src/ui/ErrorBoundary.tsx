import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  resetLabel?: string;
  onReset?: () => void;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Reusable React ErrorBoundary that isolates render/WebGL failures so a
 * single component crash shows a recoverable fallback instead of a white screen.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Caught rendering error:', error, info.componentStack);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback !== undefined) {
      return this.props.fallback;
    }

    return (
      <div
        role="alert"
        data-testid="error-boundary-fallback"
        style={{
          padding: '20px',
          margin: '12px',
          borderRadius: '10px',
          background: 'rgba(15, 23, 42, 0.94)',
          border: '1px solid rgba(248, 113, 113, 0.6)',
          color: '#f8fafc',
          textAlign: 'center',
          maxWidth: '460px',
          alignSelf: 'center',
        }}
      >
        <h3 style={{ margin: '0 0 8px 0', color: '#fca5a5' }}>
          {this.props.fallbackTitle ?? 'Something went wrong'}
        </h3>
        <p style={{ margin: '0 0 12px 0', fontSize: '0.88rem', color: '#cbd5e1' }}>
          {this.props.fallbackMessage ?? this.state.errorMessage ?? 'A display error occurred.'}
        </p>
        <button
          type="button"
          data-testid="error-boundary-reset"
          onClick={this.handleReset}
          style={{
            padding: '6px 14px',
            borderRadius: '6px',
            border: '1px solid #38bdf8',
            background: 'rgba(56, 189, 248, 0.15)',
            color: '#e0f2fe',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {this.props.resetLabel ?? 'Try Again'}
        </button>
      </div>
    );
  }
}
