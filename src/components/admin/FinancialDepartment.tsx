import { apiFetch } from '@/lib/api'
import React, { useState, useEffect } from 'react'
import {
  Banknote,
  TrendingUp,
  CreditCard,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Download,
  Filter,
  Users,
  Search,
  PieChart,
  Calendar,
  Layers,
  Sparkles,
  FileSpreadsheet
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'

export type FinancialSummary = {
  totalGrossRevenue: number
  realizedApprovedRevenue: number
  pendingRevenue: number
  rejectedRevenue: number
  totalOrdersCount: number
  approvedOrdersCount: number
  pendingOrdersCount: number
  rejectedOrdersCount: number
  currency: string
  realizedApprovedTomans: number
  pendingTomans: number
  grossTomans: number
}

export type EventFinancialStat = {
  id: string
  title: string
  deliveryFormat: 'online' | 'physical' | 'hybrid'
  formatLabel: string
  basePrice: number
  totalBookings: number
  approvedBookings: number
  pendingBookings: number
  grossRevenue: number
  realizedRevenue: number
  pendingRevenue: number
  arpu: number
  physicalCapacity: number
  onlineCapacity: number
  occupancyRate: number
}

export type RevenueStreamStat = {
  label: string
  realizedToman: number
  pendingToman: number
  grossToman: number
  approvedCount: number
  pendingCount: number
  totalCount: number
}

interface FinancialDepartmentProps {
  onNavigateToPayments?: () => void
  userRole?: string
}

export function FinancialDepartment({ onNavigateToPayments, userRole }: FinancialDepartmentProps) {
  const [data, setData] = useState<{
    summary: FinancialSummary
    revenueStreams?: Record<string, RevenueStreamStat>
    perEventStats: EventFinancialStat[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [formatFilter, setFormatFilter] = useState<'all' | 'online' | 'physical' | 'hybrid'>('all')

  const fetchFinancials = () => {
    setLoading(true)
    apiFetch('/api/admin/financial-stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((resData) => {
        if (resData && resData.success) {
          setData(resData)
        }
      })
      .catch(() => toast.error('خطا در دریافت آمار مالی دپارتمان'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchFinancials()
  }, [])

  // Export financial ledger to CSV
  const handleExportCSV = () => {
    if (!data?.perEventStats) return
    const headers = [
      'شناسه رویداد',
      'عنوان رویداد',
      'فرمت برگزاری',
      'شهریه پایه (تومان)',
      'تعداد کل درخواست‌ها',
      'ثبت‌نام‌های تأییدشده',
      'فیش‌های در انتظار',
      'درآمد ناخالص (تومان)',
      'درآمد وصول‌شده قطعی (تومان)',
      'درآمد در صف بررسی (تومان)',
      'میانگین درآمد به ازای هر کاربر (تومان)'
    ]

    const rows = data.perEventStats.map((e) => [
      e.id,
      `"${e.title.replace(/"/g, '""')}"`,
      e.deliveryFormat === 'online' ? 'آنلاین' : e.deliveryFormat === 'physical' ? 'حضوری' : 'ترکیبی/هیبرید',
      Math.round((Number(e.basePrice) || 0) / 10),
      e.totalBookings,
      e.approvedBookings,
      e.pendingBookings,
      Math.round((Number(e.grossRevenue) || 0) / 10),
      Math.round(e.realizedRevenue / 10),
      Math.round(e.pendingRevenue / 10),
      Math.round(e.arpu / 10)
    ])

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `BioNOVA_Financial_Report_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success('گزارش مالی جامع رویدادها با موفقیت دانلود شد.')
  }

  const filteredEvents = (data?.perEventStats || []).filter((e) => {
    if (formatFilter !== 'all' && e.deliveryFormat !== formatFilter) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      return e.title.toLowerCase().includes(q) || e.id.toLowerCase().includes(q)
    }
    return true
  })

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-emerald-600 text-white shadow-md">
              <Banknote className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-navy dark:text-white">
                  دپارتمان مالی و گزارش درآمد رویدادها (Financial Department)
                </h2>
                <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  ویژه مدیر ارشد و مدیر مالی
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                مانیتورینگ زنده جریان وجوه نقد، گزارش درآمد تفکیک‌شده به ازای هر رویداد، مطالبات در صف و تحلیل فروش
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="gap-2 text-xs font-bold border-slate-300 dark:border-slate-700"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              خروجی اکسل/CSV درآمدها
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchFinancials}
              className="gap-1.5 text-xs font-bold"
            >
              به‌روزرسانی آمار
            </Button>
          </div>
        </div>

        {/* 4 Big KPI Cards */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Realized Net Cash */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <span>درآمد وصول‌شده قطعی</span>
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono">
              {(data?.summary.realizedApprovedTomans || 0).toLocaleString('fa-IR')}
              <span className="text-xs font-sans font-medium text-slate-500 mr-1.5">تومان</span>
            </div>
            <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              {(data?.summary.approvedOrdersCount || 0).toLocaleString('fa-IR')} تراکنش تأییدشده
            </p>
          </div>

          {/* Card 2: Pending Revenue */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-400">
              <span>درآمد در صف اعتبارسنجی فیش</span>
              <Clock className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono">
              {(data?.summary.pendingTomans || 0).toLocaleString('fa-IR')}
              <span className="text-xs font-sans font-medium text-slate-500 mr-1.5">تومان</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                {(data?.summary.pendingOrdersCount || 0).toLocaleString('fa-IR')} فیش در صف بررسی
              </span>
              {onNavigateToPayments && (
                <button
                  onClick={onNavigateToPayments}
                  className="text-[11px] font-bold text-amber-700 underline hover:text-amber-800"
                >
                  بررسی فیش‌ها →
                </button>
              )}
            </div>
          </div>

          {/* Card 3: Gross Potential */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400">
              <span>کل ارزش ناخالص سفارشات</span>
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono">
              {(data?.summary.grossTomans || 0).toLocaleString('fa-IR')}
              <span className="text-xs font-sans font-medium text-slate-500 mr-1.5">تومان</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 font-semibold">
              شامل {(data?.summary.totalOrdersCount || 0).toLocaleString('fa-IR')} فاکتور ثبت‌شده
            </p>
          </div>

          {/* Card 4: Realization Rate */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <div className="flex items-center justify-between text-xs font-bold text-indigo-700 dark:text-indigo-400">
              <span>نرخ وصول و موفقیت مالی</span>
              <PieChart className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono">
              {(data?.summary.totalOrdersCount
                ? Math.round(
                    ((data.summary.approvedOrdersCount || 0) / data.summary.totalOrdersCount) * 100
                  )
                : 0
              ).toLocaleString('fa-IR')}
              <span className="text-sm font-sans mr-1">%</span>
            </div>
            <p className="mt-1 text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
              تراکنش‌های قطعی نسبت به کل
            </p>
          </div>
        </div>

        {/* 4-Stream Revenue Breakdown */}
        {data?.revenueStreams && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-extrabold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5 text-primary" />
              <span>تفکیک درآمد ۴ جریان اصلی سامانه (تومان)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(data.revenueStreams).map(([key, stream]) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy dark:text-white truncate">{stream.label}</span>
                    <span className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      {stream.approvedCount.toLocaleString('fa-IR')} قطعی
                    </span>
                  </div>
                  <div className="text-base font-black text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                    {Number(stream.realizedToman || 0).toLocaleString('fa-IR')}{' '}
                    <span className="text-[11px] font-sans font-medium text-slate-500">تومان</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>در انتظار: {Number(stream.pendingToman || 0).toLocaleString('fa-IR')} تومان</span>
                    <span>کل: {Number(stream.totalCount || 0).toLocaleString('fa-IR')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Per-Event Breakdown Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-extrabold text-navy dark:text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              جدول سودآوری و عملکرد مالی به تفکیک رویدادها
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              نمایش دقیق درآمد کسب شده، صندلی‌های تکمیل‌شده و میانگین درآمد به ازای هر دانشجو (ARPU)
            </p>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی نام رویداد..."
                className="h-8 pr-8 text-xs"
              />
            </div>

            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800 text-xs">
              <button
                onClick={() => setFormatFilter('all')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  formatFilter === 'all'
                    ? 'bg-white text-navy shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                همه
              </button>
              <button
                onClick={() => setFormatFilter('online')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  formatFilter === 'online'
                    ? 'bg-white text-navy shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                آنلاین
              </button>
              <button
                onClick={() => setFormatFilter('physical')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  formatFilter === 'physical'
                    ? 'bg-white text-navy shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                حضوری
              </button>
              <button
                onClick={() => setFormatFilter('hybrid')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  formatFilter === 'hybrid'
                    ? 'bg-white text-navy shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                ترکیبی (هیبرید)
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 font-bold bg-slate-50/50 dark:bg-slate-800/30">
                <th className="py-3 px-3">عنوان رویداد / دوره</th>
                <th className="py-3 px-3 text-center">فرمت</th>
                <th className="py-3 px-3 text-center">شهریه واحد</th>
                <th className="py-3 px-3 text-center">ثبت‌نام‌های قطعی</th>
                <th className="py-3 px-3 text-center">فیش در صف</th>
                <th className="py-3 px-3 text-left">درآمد وصول‌شده (تومان)</th>
                <th className="py-3 px-3 text-left">درآمد در صف (تومان)</th>
                <th className="py-3 px-3 text-left">ARPU (میانگین هر فرد)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredEvents.map((evt) => (
                <tr
                  key={evt.id}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3.5 px-3">
                    <p className="font-extrabold text-navy dark:text-white text-xs">{evt.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">کد: {evt.id}</p>
                  </td>

                  <td className="py-3.5 px-3 text-center">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        evt.deliveryFormat === 'online'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          : evt.deliveryFormat === 'physical'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                      }`}
                    >
                      {evt.deliveryFormat === 'online'
                        ? 'آنلاین'
                        : evt.deliveryFormat === 'physical'
                        ? 'حضوری'
                        : 'هیبرید (ترکیبی)'}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono font-semibold">
                    {Math.round((evt.basePrice || 0) / 10).toLocaleString('fa-IR')}
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono">
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {Number(evt.approvedBookings || 0).toLocaleString('fa-IR')}
                    </span>
                    {evt.physicalCapacity > 0 && (
                      <span className="text-[10px] text-slate-400 block">
                        از {Number(evt.physicalCapacity).toLocaleString('fa-IR')} صندلی
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono">
                    {evt.pendingBookings > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                        {Number(evt.pendingBookings).toLocaleString('fa-IR')} فیش
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-left font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                    {Math.round(evt.realizedRevenue / 10).toLocaleString('fa-IR')}
                  </td>

                  <td className="py-3.5 px-3 text-left font-mono font-semibold text-amber-600 dark:text-amber-400">
                    {Math.round(evt.pendingRevenue / 10).toLocaleString('fa-IR')}
                  </td>

                  <td className="py-3.5 px-3 text-left font-mono font-bold text-slate-700 dark:text-slate-300">
                    {Math.round(evt.arpu / 10).toLocaleString('fa-IR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredEvents.length === 0 && (
            <div className="py-8 text-center text-xs text-muted-foreground">
              هیچ رویدادی مطابق با فیلتر انتخابی یافت نشد.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
