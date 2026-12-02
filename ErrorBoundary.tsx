import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] dark:bg-[#0B0B0D] px-6">
          <div className="max-w-md w-full rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#151519] p-8 text-center">
            <h2 className="text-2xl font-bold mb-3">Something went wrong</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-lg bg-[#111114] dark:bg-[#F5F4EF] text-[#F7F6F2] dark:text-[#111114] text-sm font-semibold"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
