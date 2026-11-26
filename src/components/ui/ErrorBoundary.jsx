import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

/**
 * Catches render errors in a subtree and shows a recoverable error state
 * instead of a blank screen. Changing `resetKey` (e.g. the route) clears it.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  componentDidCatch(error, info) {
    if (import.meta.env?.MODE !== 'test') console.error('OPSGRID view crashed:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card error-panel" role="alert">
        <span className="confirm-icon confirm-icon--danger">
          <AlertTriangle size={18} aria-hidden="true" />
        </span>
        <h2>{this.props.title ?? 'This view failed to render'}</h2>
        <p className="muted">Your data is safe. Try again, or navigate to another module.</p>
        <pre>{String(this.state.error?.message ?? this.state.error)}</pre>
        <button type="button" className="btn btn--primary" onClick={() => this.setState({ error: null })}>
          Try again
        </button>
      </div>
    );
  }
}
