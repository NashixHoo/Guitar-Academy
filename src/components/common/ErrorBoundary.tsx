import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F8F7F4] dark:bg-[#15151A] p-4 text-[#25252A] dark:text-[#F8F7F4]">
          <div className="max-w-md w-full bg-white dark:bg-[#25252A] border border-[#D9D9D9] dark:border-[#33333E] rounded-3xl p-6 sm:p-8 shadow-xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F5E8EA] dark:bg-[#3A1E24] text-[#7B1E2B] dark:text-[#FF6B81] border border-[#E8D3D6] dark:border-[#4D2830] flex items-center justify-center mx-auto shadow-xs">
              <AlertCircle className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-black">Ops! Algo inesperado aconteceu.</h2>
              <p className="text-xs text-[#666672] dark:text-[#B8B3C0] leading-relaxed">
                Ocorreu um erro de renderização na interface. Seus dados de progresso estão salvos e seguros no dispositivo.
              </p>
            </div>

            {this.state.error && (
              <div className="bg-[#F8F7F4] dark:bg-[#1A1A20] p-3 rounded-xl border border-[#D9D9D9] dark:border-[#33333E] text-left overflow-x-auto">
                <p className="text-[11px] font-mono-code text-[#7B1E2B] dark:text-[#FF6B81] font-bold">
                  {this.state.error.toString()}
                </p>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#7B1E2B] hover:bg-[#B52A3A] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Recarregar Aplicativo</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
