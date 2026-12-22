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
    const raw = error?.message || '';
    let readable = 'Something went wrong. Please reload the page and try again.';

    if (
      raw.includes('Failed to fetch dynamically imported module') ||
      raw.includes('Loading chunk') ||
      raw.includes('Importing a module script failed') ||
      raw.includes('ChunkLoadError')
    ) {
      readable = 'A newer version of Nagri Mart is available or a file failed to load. Please reload the page.';
    } else if (raw.includes('Firebase:') || raw.includes('auth/')) {
      readable = 'We hit a temporary account or connection issue. Please reload and try again.';
    } else {
      try {
        const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
        if (parsed && parsed.error) {
          readable = 'Unable to save or load your account data right now. Please check your internet connection and reload.';
        }
      } catch {
        // use friendly fallback
      }
    }

    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Nagri Mart ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF6EF] dark:bg-[#0C1322] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[24px] p-6 shadow-sm text-center">
            <h2 className="text-xl font-bold text-[#092558] dark:text-white mb-2">
              Unable to complete request
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#94A3B8] mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] text-white text-sm font-semibold hover:bg-[#081d47] dark:hover:bg-[#23407A] transition-colors cursor-pointer"
            >
              Reload Nagri Mart
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
