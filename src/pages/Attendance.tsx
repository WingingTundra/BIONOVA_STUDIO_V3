import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { CheckCircle2, AlertCircle, CalendarCheck2, Clock, LogIn, ArrowLeft, Loader2, Wifi } from 'lucide-react'

interface TokenPreview {
  valid: boolean
  eventTitle?: string
  sessionTitle?: string
  sessionNumber?: number
  mode?: string
  windowEndsAt?: number
  reason?: string
}

export default function Attendance() {
  const { token = '' } = useParams()
  const { user } = useAuth()
  const [preview, setPreview] = useState<TokenPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [state, setState] = useState<{ kind: 'idle' | 'submitting' | 'ok' | 'err'; text: string; at?: string }>({
    kind: 'idle',
    text: '',
  })

  useEffect(() => {
    if (!token) {
      setPreview({ valid: false, reason: 'لینک حضور ناقص است.' })
      setPreviewLoading(false)
      return
    }
    let live = true
    setPreviewLoading(true)
    apiFetch(`/api/attendance/preview?token=${encodeURIComponent(token)}`)
      .then((r) => r.json().catch(() => ({ valid: false })))
      .then((data) => {
        if (live) setPreview(data)
      })
      .catch(() => {
        if (live) setPreview({ valid: false, reason: 'امکان بررسی اعتبار لینک حضور فراهم نشد.' })
      })
      .finally(() => {
        if (live) setPreviewLoading(false)
      })
    return () => {
      live = false
    }
  }, [token])

  useEffect(() => {
    if (!user || !token) return
    if (previewLoading) return
    if (preview && !preview.valid) {
      setState({ kind: 'err', text: preview.reason || 'این لینک حضور منقضی شده یا بسته است.' })
      return
    }
    let live = true
    setState({ kind: 'submitting', text: 'در حال ثبت حضور شما در جلسه…' })
    apiFetch('/api/attendance/check-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}))
        if (!live) return
        if (r.ok) {
          setState({
            kind: 'ok',
            text:
              d.status === 'already_checked_in'
                ? 'حضور شما در این جلسه قبلاً با موفقیت ثبت شده است.'
                : 'حضور شما در این جلسه با موفقیت ثبت شد.',
            at: d.at,
          })
        } else {
          setState({ kind: 'err', text: d.error || 'ثبت حضور ناموفق بود.' })
        }
      })
      .catch(() => {
        if (live) setState({ kind: 'err', text: 'ارتباط با سرور برقرار نشد؛ لطفاً دوباره تلاش کنید.' })
      })
    return () => {
      live = false
    }
  }, [user, token, previewLoading, preview])

  return (
    <main className="bio-grid min-h-[calc(100vh-72px)] py-12 px-4 dark:bg-slate-950" dir="rtl">
      <div className="container-x max-w-lg">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary">
                <CalendarCheck2 className="h-4 w-4" />
                <span>سامانه ثبت حضور بایونوا</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-navy dark:text-white">
                ثبت حضور در جلسه
              </h1>
            </div>
            {preview?.valid && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                <Wifi className="h-3.5 w-3.5" />
                {preview.mode === 'ONLINE_LINK' ? 'جلسه آنلاین' : 'پنجره باز'}
              </span>
            )}
          </div>

          {/* Session Info Card */}
          {previewLoading ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
              <span>در حال بررسی اطلاعات رویداد و جلسه…</span>
            </div>
          ) : preview?.valid ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {preview.eventTitle}
              </p>
              <p className="text-base font-black text-navy dark:text-white">
                {preview.sessionTitle}
              </p>
              {preview.windowEndsAt && (
                <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>
                    پنجره ثبت حضور تا ساعت{' '}
                    <b className="font-mono tabular-nums">
                      {new Date(preview.windowEndsAt).toLocaleTimeString('fa-IR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </b>{' '}
                    باز است.
                  </span>
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-rose-800 dark:text-rose-200">
                  لینک یا کد حضور نامعتبر است
                </p>
                <p className="text-xs leading-6 text-rose-700 dark:text-rose-300">
                  {preview?.reason || 'مهلت این کد حضور به پایان رسیده است. لطفاً لینک یا QR جدید را از برگزارکننده دریافت کنید.'}
                </p>
              </div>
            </div>
          )}

          {/* Auth & Submission State */}
          {!user ? (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm leading-7 text-slate-600 dark:text-slate-300">
                برای ثبت خودکار حضور به نام شما، ابتدا وارد حساب کاربری بایونوا شوید. بلافاصله پس از ورود، به همین صفحه برمی‌گردید و حضورتان ثبت می‌شود.
              </p>
              <Link
                to="/login"
                state={{ from: `/attendance/${token}` }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary/90 text-white px-5 py-3 text-sm font-bold transition"
              >
                <LogIn className="h-4 w-4" />
                <span>ورود به حساب و ثبت حضور</span>
              </Link>
            </div>
          ) : state.kind === 'submitting' ? (
            <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm font-bold text-primary">
              <Loader2 className="h-5 w-5 animate-spin shrink-0" />
              <span>{state.text}</span>
            </div>
          ) : state.kind === 'ok' ? (
            <div className="space-y-4">
              <div
                role="status"
                className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-start gap-3"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-100">
                    {state.text}
                  </p>
                  {state.at && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                      زمان ثبت: {new Date(state.at).toLocaleString('fa-IR')}
                    </p>
                  )}
                </div>
              </div>
              <Link
                to="/dashboard"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy hover:bg-navy/90 dark:bg-primary text-white px-5 py-3 text-sm font-bold transition"
              >
                <span>مشاهده کارنامه حضور در داشبورد</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          ) : state.kind === 'err' ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 flex items-start gap-3"
              >
                <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm font-bold leading-7 text-rose-800 dark:text-rose-200">
                  {state.text}
                </p>
              </div>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
              >
                <span>بازگشت به داشبورد کاربری</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  )
}
