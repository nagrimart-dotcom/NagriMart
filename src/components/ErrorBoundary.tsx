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

    if (raw.includes('Firebase:') || raw.includes('auth/')) {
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
        <div className="min-h-screen bg-[#fff7ea] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#eadfce] rounded-2xl p-6 shadow-sm text-center">
            <h2 className="text-xl font-bold text-[#0b2a6b] mb-2">
              Unable to complete request
            </h2>
            <p className="text-sm text-[#7a6a5a] mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#0b2a6b] text-white text-sm font-semibold hover:bg-[#092154] transition-colors cursor-pointer"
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
