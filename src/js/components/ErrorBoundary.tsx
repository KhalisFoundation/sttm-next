import React from 'react';
import { reportError } from '@/util/report-error';

interface ErrorBoundaryProps {
  // Names the part of the page in error reports ("header", "chat-panel").
  name: string;
  // What to show instead. Nothing by default, so an enhancement that breaks
  // simply disappears; a function gets a retry that mounts the children again.
  fallback?: React.ReactNode | ((retry: () => void) => React.ReactNode);
  // When this changes (a new route, a new shabad) the boundary forgets the
  // error and tries the children again.
  resetKey?: unknown;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Keeps one broken part of the page from taking the rest with it. The app has
 * one shared error screen in Layout; wrapping each chrome piece and each side
 * panel in its own boundary means a throw there costs that piece, not the
 * Gurbani on the page.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    reportError(this.props.name, error, info.componentStack ?? undefined);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error !== null && prevProps.resetKey !== this.props.resetKey) {
      this.retry();
    }
  }

  retry = () => this.setState({ error: null });

  render() {
    if (this.state.error === null) return this.props.children;
    const { fallback } = this.props;
    if (typeof fallback === 'function') return fallback(this.retry);
    return fallback ?? null;
  }
}

export default ErrorBoundary;
