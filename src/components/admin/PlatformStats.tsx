import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'

export function PlatformStats({ finance = false }: { finance?: boolean }) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await apiJson('/api/admin/platform-stats')
      setData(res)
      setError('')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const viewLabels: Record<string, string> = {
    home: 'صفحه نخست',
    superadmin: 'پنل مدیرکل',
    admin: 'پنل مدیریت',
    dashboard: 'پنل کاربری',
    login: 'ورود',
    departments: 'آموزش تخصصی',
    research: 'ریسرچ الرت',
    podcasts: 'پادکست‌ها',
    novanotes: 'نوانوت‌ها',
    'research-education': 'مرکز پژوهشی',
    'patient-education': 'آموزش بیمار',
    account: 'حساب کاربری',
    courses: 'دوره‌ها',
    contact: 'تماس',
    about: 'درباره ما'
  }

  return (
    <section
      dir="rtl"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5"
    >
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
          {finance ? 'خلاصه مالی و ثبت هزینه‌ها' : 'آمار ثبت‌شده سامانه'}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {finance
            ? 'مبالغ به تومان؛ محاسبه صرفاً بر پایه سفارش‌های تأییدشده و هزینه‌های ثبت‌شده است.'
            : 'آمار واقعی ثبت‌شده در پایگاه داده و بازدید بخش‌های مختلف'}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        data && (
          <>
            <div className={`grid grid-cols-2 ${finance ? 'md:grid-cols-3' : 'md:grid-cols-4'} gap-3`}>
              {(finance
                ? [
                    ['income', 'درآمد تأییدشده (تومان)'],
                    ['expenses', 'هزینه ثبت‌شده (تومان)'],
                    ['profit', 'مانده پس از هزینه‌ها (تومان)']
                  ]
                : [
                    ['users', 'اعضای ثبت‌نامی'],
                    ['staff', 'پرسنل فعال'],
                    ['courses', 'دوره‌ها'],
                    ['orders', 'سفارش‌ها'],
                    ['paidOrders', 'سفارش پرداخت‌شده'],
                    ['questions', 'سؤال‌ها'],
                    ['tickets', 'تیکت‌ها'],
                    ['openTickets', 'تیکت باز']
                  ]
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3.5"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                  <strong className="mt-1.5 block text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {Number(data[key] || 0).toLocaleString('fa-IR')}
                  </strong>
                </div>
              ))}
            </div>

            {finance ? (
              <div className="space-y-4">
                <form
                  className="flex flex-wrap items-end gap-3"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    setBusy(true)
                    try {
                      await apiJson('/api/admin/expenses', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ title: title.trim(), amount: Number(amount) })
                      })
                      setTitle('')
                      setAmount('')
                      toast.success('هزینه عملیاتی ثبت شد.')
                      await load()
                    } catch (e: any) {
                      setError(e.message)
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  <label className="space-y-1 flex-1 min-w-[180px]">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">عنوان هزینه</span>
                    <input
                      aria-label="عنوان هزینه"
                      placeholder="مثلاً: هزینه سرور یا طراحی"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 w-44">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">مبلغ (تومان)</span>
                    <input
                      aria-label="هزینه به تومان"
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs tabular-nums"
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="h-10 rounded-lg bg-navy dark:bg-primary px-5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {busy ? 'در حال ثبت...' : 'ثبت هزینه'}
                  </button>
                </form>

                {Array.isArray(data.costs) && data.costs.length > 0 && (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {data.costs.slice(0, 8).map((e: any) => (
                      <li key={e.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="text-slate-700 dark:text-slate-300">{e.title}</span>
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                          {Number(e.amount || 0).toLocaleString('fa-IR')} تومان
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">بازدید بخش‌های سایت</h3>
                {Object.keys(data.viewSummary || {}).length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">هنوز آمار بازدیدی ثبت نشده است.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {Object.entries(data.viewSummary || {})
                      .sort((a: any, b: any) => Number(b[1]) - Number(a[1]))
                      .map(([key, n]) => (
                        <div
                          key={key}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs"
                        >
                          <span className="text-slate-700 dark:text-slate-300">{viewLabels[key] || 'سایر صفحه‌ها'}</span>
                          <strong className="tabular-nums text-slate-900 dark:text-white">
                            {Number(n).toLocaleString('fa-IR')}
                          </strong>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </>
        )
      )}
    </section>
  )
}
