import {ArchiveButton} from './ArchiveControls'
import { apiFetch } from '@/lib/api'
import React, { useState, useEffect } from 'react'
import {
  ShoppingBag,
  AlertTriangle,
  UserCheck,
  Phone,
  Mail,
  Clock,
  Sparkles,
  ArrowRight,
  Send,
  CheckCircle2,
  Gift,
  RefreshCw,
  Search,
  Filter
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import type { AbandonedCheckout } from '@/lib/content'

export function AbandonedCheckoutsManager() {
  const [data, setData] = useState<{
    list: AbandonedCheckout[]
    analytics: {
      totalAbandoned: number
      totalLostRevenueRials: number
      totalLostRevenueTomans: number
      followedUpCount: number
      convertedCount: number
      recoveryRate: number
    }
  } | null>(null)

  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'abandoned' | 'followed_up' | 'converted'>('all')

  // Follow-up modal state
  const [selectedItem, setSelectedItem] = useState<AbandonedCheckout | null>(null)
  const [followUpNote, setFollowUpNote] = useState('')
  const [followUpStatus, setFollowUpStatus] = useState<'followed_up' | 'converted'>('followed_up')
  const [sendPromo, setSendPromo] = useState(true)
  const [promoCode, setPromoCode] = useState('RETENTION15')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchAbandoned = () => {
    setLoading(true)
    apiFetch('/api/admin/abandoned-checkouts')
      .then((res) => (res.ok ? res.json() : null))
      .then((resData) => {
        if (resData && resData.success) {
          setData(resData)
        }
      })
      .catch(() => toast.error('خطا در دریافت آمار سبدهای رهاشده'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchAbandoned()
  }, [])

  const handleOpenFollowUp = (item: AbandonedCheckout) => {
    setSelectedItem(item)
    setFollowUpNote(item.followUpNote || 'تماس تلفنی برقرار شد؛ کاربر درخواست تخفیف تکمیلی داشت.')
    setFollowUpStatus('followed_up')
    setSendPromo(true)
    setPromoCode((item as any).promoSent || 'RETENTION15')
  }

  const handleConfirmFollowUp = async () => {
    if (!selectedItem) return
    setIsSubmitting(true)
    try {
      const cleanPromo = promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'RETENTION15'
      const res = await apiFetch(`/api/admin/abandoned-checkouts/${selectedItem.id}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note: followUpNote.trim(),
          status: followUpStatus,
          sendDiscountPromo: sendPromo,
          promoCode: cleanPromo,
        })
      })

      if (res.ok) {
        toast.success(
          sendPromo
            ? `اقدام پیگیری ثبت شد و کد تخفیف «${cleanPromo}» به‌صورت خودکار فعال و ارسال گردید.`
            : 'اقدام پیگیری با موفقیت ثبت شد.'
        )
        setSelectedItem(null)
        fetchAbandoned()
      } else {
        toast.error('خطا در ثبت پیگیری')
      }
    } catch {
      toast.error('خطای شبکه')
    } finally {
      setIsSubmitting(false)
    }
  }

  const list = data?.list || []
  const filtered = list.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      return (
        item.userName.toLowerCase().includes(q) ||
        item.userPhone.includes(q) ||
        item.userEmail.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white shadow-md">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-navy dark:text-white">
                ثبت‌نام‌های رهاشده و قیف تبدیل (Abandoned Checkout Audit)
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                ردیابی کاربرانی که تا مرحله انتخاب دوره و شماره کارت پیش رفته اما پرداخت را نهایی نکرده‌اند؛ امکان ارسال پیامک پیگیری و کد تخفیف بازگشت
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={fetchAbandoned} className="gap-1.5 text-xs font-bold">
            <RefreshCw className="h-3.5 w-3.5" />
            به‌روزرسانی
          </Button>
        </div>

        {/* Analytics Summary Cards */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
            <span className="text-xs font-bold text-rose-700 dark:text-rose-400 block">
              تعداد موارد انصراف در مرحله پرداخت
            </span>
            <span className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono block">
              {Number(data?.analytics.totalAbandoned || 0).toLocaleString('fa-IR')}
            </span>
            <span className="mt-1 text-[11px] text-rose-600 block font-medium">دانشجوی مستعد پیگیری</span>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 block">
              مبلغ بالقوه در معرض ریزش (تومان)
            </span>
            <span className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono block">
              {(data?.analytics.totalLostRevenueTomans || 0).toLocaleString('fa-IR')}
              <span className="text-xs font-sans font-medium text-slate-500 mr-1.5">تومان</span>
            </span>
            <span className="mt-1 text-[11px] text-amber-600 block font-medium">شهریه تکمیل‌نشده</span>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400 block">
              اقدامات پیگیری انجام‌شده
            </span>
            <span className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono block">
              {Number(data?.analytics.followedUpCount || 0).toLocaleString('fa-IR')}
            </span>
            <span className="mt-1 text-[11px] text-indigo-600 block font-medium">تماس و ارسال پیامک</span>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 block">
              نرخ بازیابی و بازگشت دانشجو
            </span>
            <span className="mt-2 text-2xl font-extrabold text-navy dark:text-white font-mono block">
              {Number(data?.analytics.recoveryRate || 0).toLocaleString('fa-IR')}%
            </span>
            <span className="mt-1 text-[11px] text-emerald-600 block font-medium">تبدیل موفق پس از پیگیری</span>
          </div>
        </div>
      </div>

      {/* Audit List Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-extrabold text-navy dark:text-white">
              فهرست جلسات پرداخت رهاشده دانشجویان
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              کارشناسان پذیرش می‌توانند با دانشجو تماس گرفته یا کد تخفیف ویژه برای نهایی‌سازی ارسال نمایند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی نام، تلفن یا دوره..."
                className="h-8 pr-8 text-xs"
              />
            </div>

            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800 text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  statusFilter === 'all'
                    ? 'bg-white text-navy shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                همه
              </button>
              <button
                onClick={() => setStatusFilter('abandoned')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  statusFilter === 'abandoned'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                نیازمند پیگیری
              </button>
              <button
                onClick={() => setStatusFilter('followed_up')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  statusFilter === 'followed_up'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                پیگیری‌شده
              </button>
              <button
                onClick={() => setStatusFilter('converted')}
                className={`rounded px-2.5 py-1 font-bold transition-all ${
                  statusFilter === 'converted'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                بازیابی‌شده
              </button>
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 font-bold bg-slate-50/50 dark:bg-slate-800/30">
                <th className="py-3 px-3">دانشجو / مشتری بالقوه</th>
                <th className="py-3 px-3">رویداد مورد نظر</th>
                <th className="py-3 px-3">آخرین مرحله ثبت‌نام</th>
                <th className="py-3 px-3 text-center">شهریه رویداد</th>
                <th className="py-3 px-3 text-center">زمان انصراف</th>
                <th className="py-3 px-3 text-center">وضعیت</th>
                <th className="py-3 px-3 text-left">اقدام پیگیری</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-3">
                    <p className="font-extrabold text-navy dark:text-white text-xs">{item.userName}</p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground font-mono" dir="ltr">
                      {item.userPhone && (
                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                          <Phone className="h-3 w-3 text-emerald-600" />
                          {item.userPhone}
                        </span>
                      )}
                      {item.userEmail && <span>· {item.userEmail}</span>}
                    </div>
                  </td>

                  <td className="py-3.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                    {item.courseTitle}
                  </td>

                  <td className="py-3.5 px-3">
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50">
                      {item.stepReached}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono font-bold">
                    {Math.round((item.amount || 0) / 10).toLocaleString('fa-IR')} تومان
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono text-[11px] text-slate-500">
                    {new Date(item.timestamp).toLocaleTimeString('fa-IR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}{' '}
                    - {new Date(item.timestamp).toLocaleDateString('fa-IR')}
                  </td>

                  <td className="py-3.5 px-3 text-center">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        item.status === 'abandoned'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : item.status === 'followed_up'
                          ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {item.status === 'abandoned'
                        ? 'انصراف داده'
                        : item.status === 'followed_up'
                        ? 'پیگیری‌شده'
                        : 'ثبت‌نام نهایی شد'}
                    </span>
                    {item.followUpNote && (
                      <span className="block text-[10px] text-slate-400 mt-1 truncate max-w-[140px]" title={item.followUpNote}>
                        {item.followUpNote}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-left"><ArchiveButton kind="abandoned" id={item.id} onDone={fetchAbandoned}/>
                    <Button
                      size="sm"
                      onClick={() => handleOpenFollowUp(item)}
                      className="gap-1.5 text-xs font-bold bg-navy text-white hover:bg-navy/90 dark:bg-primary shadow-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                      پیگیری و تخفیف
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="py-10 text-center text-xs text-muted-foreground">
              هیچ مورد انصرافی با این فیلتر یافت نشد.
            </div>
          )}
        </div>
      </div>

      {/* Follow-up & Promo Code Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-extrabold text-navy dark:text-white flex items-center gap-2">
                <Gift className="h-5 w-5 text-primary" />
                پیگیری و بازیابی سبد خرید رهاشده
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/40 space-y-1">
                <p className="font-bold text-navy dark:text-white">نام دانشجو: {selectedItem.userName}</p>
                <p className="text-slate-600 dark:text-slate-400 font-mono">
                  شماره موبایل: {selectedItem.userPhone || 'نامشخص'} · رویداد: {selectedItem.courseTitle}
                </p>
                <p className="text-amber-700 dark:text-amber-400 font-semibold">
                  مرحله انصراف: {selectedItem.stepReached}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  یادداشت پیگیری کارشناس پذیرش:
                </label>
                <Textarea
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="نتیجه تماس تلفنی یا ارسال پیامک را بنویسید..."
                  rows={3}
                  className="text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  وضعیت جدید پرونده:
                </label>
                <select
                  value={followUpStatus}
                  onChange={(e) => setFollowUpStatus(e.target.value as any)}
                  className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="followed_up">پیگیری تلفنی انجام شد (در انتظار پاسخ)</option>
                  <option value="converted">موفق: دانشجو برگشت و فیش را واریز کرد</option>
                  <option value="abandoned">انصراف قطعی (تمایل به شرکت ندارد)</option>
                </select>
              </div>

              <div className="space-y-2.5 border border-emerald-200 bg-emerald-50/50 p-3 rounded-xl dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-emerald-700 dark:text-emerald-400">
                  <input
                    type="checkbox"
                    checked={sendPromo}
                    onChange={(e) => setSendPromo(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  فعال‌سازی و ارسال خودکار کد تخفیف ویژه بازگشت (۱۵٪ تخفیف معتبر به مدت ۱۴ روز) به کاربر
                </label>
                {sendPromo && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                      کد تخفیف ارسالی:
                    </span>
                    <Input
                      dir="ltr"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      placeholder="RETENTION15"
                      className="h-8 max-w-[180px] bg-white dark:bg-slate-900 font-mono text-xs font-bold uppercase"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <Button variant="outline" size="sm" onClick={() => setSelectedItem(null)}>
                انصراف
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmFollowUp}
                disabled={isSubmitting}
                className="gap-2 bg-emerald-600 font-extrabold text-white hover:bg-emerald-700 shadow"
              >
                {isSubmitting ? 'در حال ثبت...' : 'ثبت نتیجه پیگیری'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
