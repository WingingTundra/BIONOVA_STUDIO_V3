import React from 'react'
import { AlertTriangle, Check, Copy, Home, RefreshCw, PhoneCall } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { reportClientError } from '@/lib/errorReporter'

interface ErrorBoundaryState {
  hasError: boolean
  reportId: string | null
  copied: boolean
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, reportId: null, copied: false }
  }

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Keep technical stack traces out of the user interface; transmit sanitized telemetry to backend monitoring.
    void reportClientError({
      error,
      componentStack: info?.componentStack || undefined,
      source: 'react_error_boundary',
      route: typeof window !== 'undefined' ? window.location.pathname : '/',
    }).then((result) => {
      if (result.id && this.state.hasError) {
        this.setState({ reportId: result.id })
      }
    })
  }

  handleRetry = () => {
    this.setState({ hasError: false, reportId: null, copied: false })
  }

  handleReload = () => {
    window.location.assign('/')
  }

  handleCopyReportId = () => {
    if (!this.state.reportId) return
    navigator.clipboard?.writeText(this.state.reportId).then(() => {
      this.setState({ copied: true })
      setTimeout(() => this.setState({ copied: false }), 2500)
    }).catch(() => {})
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div
        dir="rtl"
        className="bio-grid flex min-h-screen items-center justify-center bg-slate-50 px-4 py-16 dark:bg-slate-950"
      >
        <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <AlertTriangle className="h-8 w-8" />
          </div>

          <p className="mt-5 font-latin text-xs font-bold uppercase tracking-[0.22em] text-rose-600 dark:text-rose-400">
            BIONOVA / UNEXPECTED ERROR
          </p>
          <h1 className="mt-2 text-2xl font-black text-navy dark:text-white">
            خطای غیرمنتظره‌ای رخ داد
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
            متأسفانه در بارگذاری این بخش مشکلی پیش آمد. گزارش این خطا به‌صورت خودکار برای تیم فنی ثبت شد؛ می‌توانید دوباره تلاش کنید یا به صفحه اصلی بازگردید.
          </p>

          {this.state.reportId && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <span>کد پیگیری خطا:</span>
              <span dir="ltr" className="font-bold text-slate-900 dark:text-white">{this.state.reportId}</span>
              <button
                type="button"
                onClick={this.handleCopyReportId}
                className="inline-flex items-center gap-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-sans font-bold text-primary hover:bg-primary/5"
              >
                {this.state.copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{this.state.copied ? 'کپی شد' : 'کپی'}</span>
              </button>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button onClick={this.handleRetry} className="gap-2 rounded-xl font-bold">
              <RefreshCw className="h-4 w-4" />
              تلاش مجدد
            </Button>
            <Button
              variant="outline"
              onClick={this.handleReload}
              className="gap-2 rounded-xl font-bold"
            >
              <Home className="h-4 w-4" />
              بازگشت به صفحه اصلی
            </Button>
          </div>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <PhoneCall className="h-3.5 w-3.5" />
            در صورت تکرار مشکل، با تیم پشتیبانی بایونوا تماس بگیرید.
          </p>
        </div>
      </div>
    )
  }
}
