import React, { ErrorInfo, ReactNode } from 'react';

export interface FeatureErrorBoundaryProps {
  readonly children: ReactNode;
  readonly featureName: string;
  /** Changing this key automatically resets a tripped boundary (e.g. switching workspace). */
  readonly resetKey?: string | number | boolean;
  /** Use 'app' for root-level shell protection and 'feature' for isolated modules/overlays. */
  readonly variant?: 'feature' | 'app';
}

interface FeatureErrorBoundaryState {
  hasError: boolean;
  lastResetKey: string | number | boolean | undefined;
}

/** Keeps an isolated workspace, overlay, or lazy chunk failure from crashing the shell. */
export class FeatureErrorBoundary extends React.Component<FeatureErrorBoundaryProps, FeatureErrorBoundaryState> {
  state: FeatureErrorBoundaryState = { hasError: false, lastResetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<FeatureErrorBoundaryState> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    props: FeatureErrorBoundaryProps,
    state: FeatureErrorBoundaryState,
  ): Partial<FeatureErrorBoundaryState> | null {
    if (props.resetKey !== state.lastResetKey) {
      return { hasError: false, lastResetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`Unable to render ${this.props.featureName}`, error, errorInfo);
  }

  retry = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) {
      if (this.props.variant === 'app') {
        return (
          <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100" role="alert">
            <section className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-6 shadow-2xl">
              <h1 className="text-base font-semibold text-amber-100">{this.props.featureName} encountered an error</h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Your session was protected from a blank crash. Retry rendering or reload the page if the issue persists.
              </p>
              <button
                type="button"
                onClick={this.retry}
                className="mt-4 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
              >
                Retry application
              </button>
            </section>
          </main>
        );
      }

      return (
        <section className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4" role="alert">
          <h2 className="text-sm font-semibold text-amber-100">{this.props.featureName} is unavailable</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            The rest of the workspace is still available. Retry this optional feature or return to another workspace.
          </p>
          <button
            type="button"
            onClick={this.retry}
            className="mt-3 rounded-lg border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/10"
          >
            Retry feature
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
