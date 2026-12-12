import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/** Catches render and lazy-chunk failures so the storefront shows a recovery UI instead of a blank page. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section
        role="alert"
        className="min-h-[55vh] flex items-center justify-center px-4 py-12 bg-[#FAF6EE]"
      >
        <div className="max-w-md w-full rounded-2xl border border-[#FED7AA] bg-white p-7 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#FFF4E8] text-[#EA580C] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#18181B]">
            Something went wrong loading this view
          </h2>
          <p className="text-xs text-[#57534E] leading-relaxed break-words">
            {this.state.message}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-[#18181B] text-xs font-semibold hover:bg-[#F3F2EE] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      </section>
    );
  }
}
