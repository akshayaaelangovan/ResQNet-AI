import { Component, ErrorInfo, ReactNode } from 'react'
import { AlertOctagon, RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo)
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
            <AlertOctagon className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-display font-bold text-text-primary mb-2">
            Application Error
          </h2>
          <p className="text-sm text-text-muted max-w-md mb-6">
            We encountered an unexpected error. Our team has been notified. Please try reloading the page.
          </p>
          
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-6 py-2.5 bg-brand-orange hover:bg-brand-orange-light text-white rounded-lg text-sm font-semibold transition-all shadow-orange-glow focus:outline-none"
          >
            <RefreshCw className="w-4 h-4" />
            Reload Page
          </button>

          {process.env.NODE_ENV === 'development' && this.state.error && (
            <pre className="mt-8 p-4 bg-surface-card border border-surface-border rounded text-left text-[10px] text-red-400 overflow-auto max-w-full font-mono">
              {this.state.error.toString()}
            </pre>
          )}
        </div>
      )
    }

    return this.props.children
  }
}
