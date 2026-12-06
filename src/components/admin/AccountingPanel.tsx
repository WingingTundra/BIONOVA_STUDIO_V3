import { useEffect, useMemo, useState } from 'react'
import { Plus, Printer, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'
import { ArchiveButton } from './ArchiveControls'

export function AccountingPanel() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [kind, setKind] = useState('income')
  const [party, setParty] = useState('')
  const [description, setDescription] = useState('')
  const [lines, setLines] = useState([{ title: '', quantity: 1, unitPrice: 0 }])
  const [invoice, setInvoice] = useState<any>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Table search, filter, sort
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | 'income' | 'expense'>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'amount'>('newest')

  // Inline void form (replaces browser prompt)
  const [voidTarget, setVoidTarget] = useState<any>(null)
  const [voidReason, setVoidReason] = useState('')
  const [voidError, setVoidError] = useState('')
  const [voidBusy, setVoidBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await apiJson('/api/admin/ledger')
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

  const total = lines.reduce((n, l) => n + l.quantity * l.unitPrice, 0)
  const formatNum = (n: number) => Number(n || 0).toLocaleString('fa-IR')

  const filteredRows = useMemo(() => {
    const rows: any[] = Array.isArray(data?.rows) ? [...data.rows] : []
    const q = search.trim().toLowerCase()
    const matched = rows.filter((r) => {
      if (kindFilter !== 'all' && r.kind !== kindFilter) return false
      if (!q) return true
      return `${r.number || ''} ${r.party || ''} ${r.description || ''}`.toLowerCase().includes(q)
    })
    matched.sort((a, b) => {
      if (sortBy === 'amount') return Number(b.total || 0) - Number(a.total || 0)
      const ta = new Date(a.createdAt || 0).getTime()
      const tb = new Date(b.createdAt || 0).getTime()
      return sortBy === 'oldest' ? ta - tb : tb - ta
    })
    return matched
  }, [data?.rows, search, kindFilter, sortBy])

  const handleVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!voidTarget) return
    const reason = voidReason.trim()
    if (!reason) {
      setVoidError('ذکر دلیل ابطال سند الزامی است.')
      return
    }
    setVoidBusy(true)
    setVoidError('')
    try {
      await apiJson(`/api/admin/ledger/${voidTarget.id}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      })
      toast.success(`سند ${voidTarget.number} باطل شد و سابقه آن حفظ گردید.`)
      setVoidTarget(null)
      setVoidReason('')
      await load()
    } catch (e: any) {
      setVoidError(e.message)
    } finally {
      setVoidBusy(false)
    }
  }

  const inputClass =
    'h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

  return (
    <section className="space-y-6" dir="rtl">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">حسابداری شرکت</h2>
          <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">
            مبالغ به تومان ثبت می‌شوند. درآمد سفارش‌های تأییدشده به‌صورت خودکار محاسبه می‌شود؛ آن‌ها را دوباره به‌عنوان درآمد دستی وارد نکنید.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}

        {loading && !data ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : (
          data && (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ['income', 'درآمد کل'],
                  ['sales', 'فروش تأییدشده'],
                  ['expenses', 'هزینه‌ها'],
                  ['profit', 'سود / زیان ثبت‌شده']
                ].map(([key, label]) => (
                  <div
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4"
                    key={key}
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                    <strong className="mt-1.5 block text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {formatNum(data[key])} تومان
                    </strong>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                سود بر پایه همه درآمدها و هزینه‌های ثبت‌شده محاسبه می‌شود. این سامانه دفتر و فاکتور داخلی است و به سامانه مالیاتی یا درگاه بانکی متصل نیست.
              </p>
            </>
          )
        )}
      </div>

      {/* Create Ledger Entry Form */}
      <form
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try {
            const row = await apiJson('/api/admin/ledger', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ kind, party, description, lines })
            })
            setInvoice(row)
            setLines([{ title: '', quantity: 1, unitPrice: 0 }])
            setParty('')
            setDescription('')
            setError('')
            toast.success(`سند ${row.number} ثبت و صادر شد.`)
            await load()
          } catch (e: any) {
            setError(e.message)
          } finally {
            setBusy(false)
          }
        }}
      >
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">ثبت سند جدید و صدور فاکتور داخلی</h3>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">نوع سند</span>
            <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
              <option value="income">درآمد</option>
              <option value="expense">هزینه</option>
            </select>
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">طرف حساب</span>
            <input
              value={party}
              onChange={(e) => setParty(e.target.value)}
              maxLength={200}
              placeholder="نام شخص یا سازمان"
              className={inputClass}
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">شرح کلی</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              placeholder="توضیح مختصر سند"
              className={inputClass}
            />
          </label>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">ردیف‌های سند</p>
          {lines.map((line, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_90px_150px_auto] gap-2 items-center">
              <input
                aria-label={`شرح ردیف ${i + 1}`}
                required
                maxLength={200}
                placeholder="شرح ردیف"
                value={line.title}
                onChange={(e) =>
                  setLines(lines.map((l, j) => (j === i ? { ...l, title: e.target.value } : l)))
                }
                className={inputClass}
              />
              <input
                aria-label="تعداد"
                type="number"
                min="1"
                step="1"
                required
                value={line.quantity}
                onChange={(e) =>
                  setLines(lines.map((l, j) => (j === i ? { ...l, quantity: Number(e.target.value) } : l)))
                }
                className={`${inputClass} tabular-nums`}
              />
              <input
                aria-label="قیمت واحد تومان"
                type="number"
                min="0"
                step="1"
                required
                value={line.unitPrice}
                onChange={(e) =>
                  setLines(lines.map((l, j) => (j === i ? { ...l, unitPrice: Number(e.target.value) } : l)))
                }
                className={`${inputClass} tabular-nums`}
              />
              <button
                type="button"
                disabled={lines.length === 1}
                onClick={() => setLines(lines.filter((_, j) => j !== i))}
                aria-label="حذف ردیف"
                className="inline-flex h-10 items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف</span>
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            onClick={() => setLines([...lines, { title: '', quantity: 1, unitPrice: 0 }])}
          >
            <Plus className="h-3.5 w-3.5" />
            ردیف جدید
          </button>

          <div className="flex flex-wrap items-center gap-4">
            <strong className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
              جمع کل: {formatNum(total)} تومان
            </strong>
            <button
              disabled={busy}
              className="h-10 rounded-lg bg-navy dark:bg-primary px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'در حال ثبت...' : 'ثبت نهایی و صدور سند'}
            </button>
          </div>
        </div>
      </form>

      {/* Inline Void Reason Panel */}
      {voidTarget && (
        <form
          onSubmit={handleVoidSubmit}
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-rose-800 dark:text-rose-300">
              ابطال سند {voidTarget.number}
            </h3>
            <button
              type="button"
              onClick={() => {
                setVoidTarget(null)
                setVoidReason('')
                setVoidError('')
              }}
              aria-label="بستن فرم ابطال"
              className="rounded p-1 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            سابقه این سند در دفتر حسابداری حفظ می‌شود و فقط وضعیت آن به «باطل‌شده» تغییر می‌کند.
          </p>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">دلیل ابطال سند *</span>
            <input
              type="text"
              value={voidReason}
              onChange={(e) => {
                setVoidReason(e.target.value)
                if (voidError) setVoidError('')
              }}
              placeholder="مثلاً: ثبت تکراری یا اصلاح مبلغ سند"
              className={inputClass}
              autoFocus
            />
          </label>
          {voidError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {voidError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setVoidTarget(null)
                setVoidReason('')
                setVoidError('')
              }}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={voidBusy}
              className="h-9 rounded-lg bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {voidBusy ? 'در حال ثبت ابطال...' : 'تأیید ابطال سند'}
            </button>
          </div>
        </form>
      )}

      {/* Ledger Table with Search, Filter & Sort */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در شماره سند، طرف حساب یا شرح..."
              aria-label="جستجو در اسناد حسابداری"
              className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-9 pe-3 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
              {(
                [
                  ['all', 'همه'],
                  ['income', 'درآمد'],
                  ['expense', 'هزینه']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setKindFilter(key)}
                  className={`rounded-md px-3 py-1 font-semibold transition-colors whitespace-nowrap ${
                    kindFilter === key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              aria-label="مرتب‌سازی اسناد"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="newest">جدیدترین</option>
              <option value="oldest">قدیمی‌ترین</option>
              <option value="amount">بیشترین مبلغ</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400">
                {['شماره سند', 'تاریخ', 'نوع و وضعیت', 'طرف حساب', 'مبلغ (تومان)', 'عملیات'].map((t) => (
                  <th key={t} className="px-4 py-3 font-semibold whitespace-nowrap">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    {search || kindFilter !== 'all'
                      ? 'سندی با فیلتر انتخاب‌شده یافت نشد.'
                      : 'هنوز سند حسابداری ثبت نشده است.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap" dir="ltr">
                      {r.number}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {new Date(r.createdAt).toLocaleDateString('fa-IR')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          r.voidedAt
                            ? 'text-rose-600 dark:text-rose-400'
                            : r.kind === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {r.kind === 'income' ? 'درآمد' : 'هزینه'}
                        {r.voidedAt ? ' · باطل‌شده' : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{r.party || '—'}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                      {formatNum(r.total)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          onClick={() => setInvoice(r)}
                        >
                          فاکتور
                        </button>
                        {!r.voidedAt && (
                          <button
                            type="button"
                            className="rounded-lg border border-rose-200 dark:border-rose-900 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            onClick={() => {
                              setVoidTarget(r)
                              setVoidReason('')
                              setVoidError('')
                            }}
                          >
                            ابطال
                          </button>
                        )}
                        <ArchiveButton kind="ledger" id={r.id} onDone={load} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Operational Expenses List */}
      {!!data?.expenseRows?.length && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">هزینه‌های عملیاتی ثبت‌شده</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.expenseRows.map((r: any) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between py-3 gap-2 text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {r.title} · <strong className="tabular-nums">{formatNum(r.amount)} تومان</strong>
                </span>
                <ArchiveButton kind="expenses" id={r.id} onDone={load} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Printable Internal Invoice */}
      {invoice && (
        <div
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          id="invoice-print"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">بایونوا، آینده‌سازان زیست‌پژوه</h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                سند داخلی {invoice.kind === 'income' ? 'درآمد' : 'هزینه'} — شماره{' '}
                <span dir="ltr" className="font-mono font-bold">
                  {invoice.number}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInvoice(null)}
              aria-label="بستن پیش‌نمایش فاکتور"
              className="invoice-action rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs text-slate-700 dark:text-slate-300">
            تاریخ: {new Date(invoice.createdAt).toLocaleDateString('fa-IR')} · طرف حساب: {invoice.party || '—'}
          </p>
          {invoice.description && <p className="text-xs text-slate-600 dark:text-slate-400">{invoice.description}</p>}

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2">شرح</th>
                  <th className="py-2">تعداد</th>
                  <th className="py-2">قیمت واحد</th>
                  <th className="py-2">جمع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoice.lines.map((l: any, i: number) => (
                  <tr key={i}>
                    <td className="py-2.5">{l.title}</td>
                    <td className="py-2.5 tabular-nums">{formatNum(l.quantity)}</td>
                    <td className="py-2.5 tabular-nums">{formatNum(l.unitPrice)}</td>
                    <td className="py-2.5 font-semibold tabular-nums">{formatNum(l.quantity * l.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <strong className="text-sm font-extrabold tabular-nums">جمع کل: {formatNum(invoice.total)} تومان</strong>
            <button
              type="button"
              className="invoice-action inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              چاپ / ذخیره PDF
            </button>
          </div>
          {invoice.voidedAt && (
            <p className="text-xs font-semibold text-rose-600">باطل‌شده: {invoice.voidReason}</p>
          )}
          <p className="text-xs text-slate-500">این سند داخلی است و فاکتور رسمی مالیاتی نیست.</p>
        </div>
      )}

      <style>
        {
          '@media print{body *{visibility:hidden}#invoice-print,#invoice-print *{visibility:visible}#invoice-print{position:absolute;inset:0;background:white;color:black}.invoice-action{display:none}}'
        }
      </style>
    </section>
  )
}
