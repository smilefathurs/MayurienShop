'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';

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
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-[#fcf9f8] dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7]">
          <div className="max-w-md w-full p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow-lg text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#ffd9e3] text-[#3e0020] border-2 border-[#1c1b1b] flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl">sentiment_very_dissatisfied</span>
            </div>
            <h1 className="font-headline text-2xl font-bold">Ups, Terjadi Kesalahan!</h1>
            <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
              Aplikasi mengalami kendala tak terduga. Silakan muat ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="neo-btn px-6 py-3 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow cursor-pointer"
            >
              Muat Ulang Halaman 🔄
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
