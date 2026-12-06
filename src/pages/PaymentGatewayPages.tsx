import { useEffect, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  ShieldCheck,
  XCircle,
  ArrowRight,
  CreditCard,
  Loader2,
  FlaskConical,
  LayoutDashboard,
} from 'lucide-react'
import { apiJson } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { Button } from '@/components/ui/button'
import { extractOrderTaxBreakdown } from '@/lib/tax'
import { toast } from 'sonner'

export function GatewaySandboxPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const txId = params.get('tx') || ''

  const [tx, setTx] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!txId || !user) {
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    apiJson(`/api/payments/gateway/tx/${encodeURIComponent(txId)}`)
      .then((data) => {
        if (!alive) return
        setTx(data)
        if (data.status === 'verified') {
          navigate(`/checkout/callback?tx=${encodeURIComponent(txId)}&Status=OK&Authority=${encodeURIComponent(data.authority || '')}`, { replace: true })
        }
      })
      .catch((err: any) => {
        if (alive) setError(err?.message || 'اطلاعات تراکنش درگاه یافت نشد.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [txId, user, navigate])

  const submitSandboxResult = async (ok: boolean) => {
    if (!tx) return
    setProcessing(true)
    try {
      const res = await apiJson('/api/payments/gateway/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txId: tx.id,
          status: ok ? 'OK' : 'NOK',
          authority: tx.authority,
          sandboxToken: tx.sandboxToken,
        }),
      })
      if (res.verified) {
        toast.success('پرداخت با موفقیت تأیید و دسترسی شما فعال شد.')
      }
      navigate(
        `/checkout/callback?tx=${encodeURIComponent(tx.id)}&Status=${ok ? 'OK' : 'NOK'}&Authority=${encodeURIComponent(tx.authority || '')}`,
        { replace: true }
      )
    } catch (err: any) {
      toast.error(err?.message || 'خطا در ثبت نتیجه پرداخت')
    } finally {
      setProcessing(false)
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4" dir="rtl">
        <h1 className="text-xl font-black text-navy dark:text-white">ورود برای ادامه پرداخت الزامی است</h1>
        <Button asChild>
          <Link to={`/login?redirect=${encodeURIComponent(`/checkout/sandbox?tx=${txId}`)}`}>ورود به حساب کاربری</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12" dir="rtl">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-navy dark:text-white">
                شبیه‌ساز امن درگاه پرداخت آنلاین
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                حالت آزمایشی پیش از اتصال اطلاعات پذیرنده بانکی (زرین‌پال / آیدی‌پی)
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-amber-700 dark:text-amber-300">SANDBOX</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500 flex flex-col items-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span>در حال بارگذاری مشخصات تراکنش...</span>
          </div>
        ) : error || !tx ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-center text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300 space-y-4">
            <p>{error || 'تراکنش معتبر یافت نشد.'}</p>
            <Button asChild variant="outline" size="sm">
              <Link to="/checkout">بازگشت به صفحه پرداخت</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">پذیرنده:</span>
                <span className="font-bold text-navy dark:text-white">مؤسسه زیست‌فناوری بایونوا (BioNOVA)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">شناسه تراکنش:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300" dir="ltr">{tx.id}</span>
              </div>
              {(() => {
                const txTax = extractOrderTaxBreakdown(tx)
                if (!txTax.hasStoredTax) return null
                return (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-500">مبلغ پایه:</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {txTax.baseToman.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        مالیات ({txTax.taxRatePercent.toLocaleString('fa-IR')}٪):
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        + {txTax.taxAmountToman.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                  </>
                )
              })()}
              <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-800 pt-2.5">
                <span className="font-bold text-navy dark:text-white">مبلغ نهایی قابل پرداخت:</span>
                <span className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {Number(tx.amountToman || 0).toLocaleString('fa-IR')} تومان
                </span>
              </div>
            </div>

            {Array.isArray(tx.items) && tx.items.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="font-bold text-slate-700 dark:text-slate-300">اقلام سفارش:</p>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                  {tx.items.map((it: any) => (
                    <li key={`${it.kind}-${it.id}`} className="flex items-center justify-between px-3 py-2">
                      <span className="font-semibold text-navy dark:text-slate-200">{it.title}</span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-400">
                        {Number(it.allocatedToman || 0).toLocaleString('fa-IR')} تومان
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3.5 text-[11px] leading-6 text-indigo-950 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-1" />
              <span>
                با زدن «پرداخت موفق»، جریان کامل اعتبارسنجی سمت سرور، ثبت سفارش و فعال‌سازی آنی دسترسی دوره/اشتراک/فایل بدون کسر وجه واقعی آزمایش می‌شود. پس از ثبت اطلاعات پذیرنده در بخش تنظیمات مدیرکل، همین مسیر به درگاه بانکی واقعی متصل خواهد شد.
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              <Button
                type="button"
                disabled={processing}
                onClick={() => void submitSandboxResult(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-5 gap-2"
              >
                <CreditCard className="h-4 w-4" />
                <span>{processing ? 'در حال ثبت...' : 'تأیید پرداخت موفق (تست)'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={processing}
                onClick={() => void submitSandboxResult(false)}
                className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 py-5 font-bold"
              >
                انصراف و بازگشت ناموفق
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function GatewayCallbackPage() {
  const [params] = useSearchParams()
  const { user, refreshUser } = useAuth()
  const { clearCart } = useCart()

  const txId = params.get('tx') || ''
  const statusParam = params.get('Status') || params.get('status') || ''
  const authority = params.get('Authority') || params.get('id') || ''

  const [state, setState] = useState<{
    loading: boolean
    verified: boolean
    cancelled: boolean
    refId: string
    amountToman: number
    subtotalBeforeTaxToman?: number
    taxRatePercent?: number
    taxAmountToman?: number
    orders: any[]
    error: string
  }>({
    loading: true,
    verified: false,
    cancelled: false,
    refId: '',
    amountToman: 0,
    orders: [],
    error: '',
  })

  useEffect(() => {
    if (!txId) {
      setState({
        loading: false,
        verified: false,
        cancelled: false,
        refId: '',
        amountToman: 0,
        orders: [],
        error: 'شناسه تراکنش پرداخت در نشانی بازگشت موجود نیست.',
      })
      return
    }
    if (!user) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: 'برای تکمیل استعلام و تأیید پرداخت، لطفاً ابتدا وارد حساب کاربری خود شوید.',
      }))
      return
    }

    let alive = true
    ;(async () => {
      try {
        // First inspect tx to see if already verified (e.g. from sandbox POST) or pending live PSP return
        const txInfo = await apiJson(`/api/payments/gateway/tx/${encodeURIComponent(txId)}`)
        if (!alive) return

        if (txInfo.status === 'verified') {
          clearCart()
          void refreshUser()
          setState({
            loading: false,
            verified: true,
            cancelled: false,
            refId: txInfo.refId || '',
            amountToman: Number(txInfo.amountToman || 0),
            subtotalBeforeTaxToman: txInfo.subtotalBeforeTaxToman,
            taxRatePercent: txInfo.taxRatePercent,
            taxAmountToman: txInfo.taxAmountToman,
            orders: txInfo.items || [],
            error: '',
          })
          return
        }

        if (txInfo.status === 'cancelled' || (statusParam && !['OK', '100', '10'].includes(statusParam.toUpperCase()))) {
          if (txInfo.status === 'pending') {
            await apiJson('/api/payments/gateway/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ txId, status: statusParam || 'NOK', authority }),
            }).catch(() => {})
          }
          if (!alive) return
          setState({
            loading: false,
            verified: false,
            cancelled: true,
            refId: '',
            amountToman: Number(txInfo.amountToman || 0),
            orders: [],
            error: '',
          })
          return
        }

        // Pending live PSP callback -> run server verification
        const verifyRes = await apiJson('/api/payments/gateway/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            txId,
            status: statusParam || 'OK',
            authority,
          }),
        })
        if (!alive) return
        if (verifyRes.verified) {
          clearCart()
          void refreshUser()
          setState({
            loading: false,
            verified: true,
            cancelled: false,
            refId: verifyRes.refId || '',
            amountToman: Number(verifyRes.amountToman || txInfo.amountToman || 0),
            subtotalBeforeTaxToman: verifyRes.subtotalBeforeTaxToman ?? txInfo.subtotalBeforeTaxToman,
            taxRatePercent: verifyRes.taxRatePercent ?? txInfo.taxRatePercent,
            taxAmountToman: verifyRes.taxAmountToman ?? txInfo.taxAmountToman,
            orders: verifyRes.orders || txInfo.items || [],
            error: '',
          })
        } else {
          setState({
            loading: false,
            verified: false,
            cancelled: Boolean(verifyRes.cancelled),
            refId: '',
            amountToman: Number(txInfo.amountToman || 0),
            orders: [],
            error: verifyRes.message || 'تراکنش توسط درگاه بانکی تأیید نشد.',
          })
        }
      } catch (err: any) {
        if (!alive) return
        setState({
          loading: false,
          verified: false,
          cancelled: false,
          refId: '',
          amountToman: 0,
          orders: [],
          error: err?.message || 'بررسی وضعیت تراکنش با خطا مواجه شد.',
        })
      }
    })()

    return () => {
      alive = false
    }
  }, [txId, statusParam, authority, user])

  return (
    <div className="mx-auto max-w-xl px-4 py-14" dir="rtl">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900 text-center space-y-6">
        {state.loading ? (
          <div className="py-10 flex flex-col items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="font-bold">در حال استعلام و تأیید نهایی تراکنش از درگاه...</p>
          </div>
        ) : state.verified ? (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-navy dark:text-white">
                پرداخت با موفقیت تأیید شد
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                کلیه دسترسی‌های خریداری‌شده به‌صورت آنی در حساب کاربری شما فعال گردید.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-right text-xs dark:border-slate-800 dark:bg-slate-950 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">کد رهگیری درگاه:</span>
                <span className="font-mono font-bold text-navy dark:text-white" dir="ltr">
                  {state.refId}
                </span>
              </div>
              {typeof state.taxRatePercent === 'number' && typeof state.taxAmountToman === 'number' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">مبلغ پایه:</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {Number(state.subtotalBeforeTaxToman ?? Math.max(0, state.amountToman - state.taxAmountToman)).toLocaleString('fa-IR')} تومان
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      مالیات ({state.taxRatePercent.toLocaleString('fa-IR')}٪):
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      + {Number(state.taxAmountToman).toLocaleString('fa-IR')} تومان
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">مبلغ نهایی پرداختی:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {state.amountToman.toLocaleString('fa-IR')} تومان
                </span>
              </div>
              {state.orders.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-2 space-y-1">
                  <p className="font-bold text-slate-700 dark:text-slate-300">آیتم‌های فعال‌شده:</p>
                  {state.orders.map((o: any, i: number) => (
                    <div key={o.id || i} className="flex justify-between text-[11px]">
                      <span>{o.serviceTitle || o.title}</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">فعال</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button asChild className="bg-navy hover:bg-navy/90 text-white font-bold gap-2">
                <Link to="/dashboard">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>ورود به پنل کاربری و دسترسی‌ها</span>
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/">بازگشت به صفحه اصلی</Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <XCircle className="h-9 w-9" />
            </div>
            <div>
              <h1 className="text-xl font-black text-navy dark:text-white">
                {state.cancelled ? 'پرداخت توسط شما لغو شد' : 'پرداخت تکمیل نشد'}
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {state.error || 'در صورت کسر وجه از حساب بانکی، مبلغ به‌صورت خودکار ظرف ۷۲ ساعت عودت داده می‌شود.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button asChild className="font-bold gap-2">
                <Link to="/checkout">
                  <ArrowRight className="h-4 w-4" />
                  <span>تلاش مجدد یا کارت‌به‌کارت</span>
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/dashboard">پنل کاربری</Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
