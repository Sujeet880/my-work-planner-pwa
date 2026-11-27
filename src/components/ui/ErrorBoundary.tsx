import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component tree:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] p-4 text-[#0F172A]">
          <div className="w-full max-w-md rounded-[14px] border border-[#E2E8F0] bg-white p-7 shadow-[var(--shadow-modal)] text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#B91C1C]">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
              Something went wrong
            </h1>
            <p className="text-[13px] text-[#475569] leading-[18px]">
              An unexpected error occurred while displaying this view. Reloading restores your workspace cleanly.
            </p>
            <div className="pt-1">
              <Button variant="primary" onClick={this.handleReload} className="w-full">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Reload application</span>
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
