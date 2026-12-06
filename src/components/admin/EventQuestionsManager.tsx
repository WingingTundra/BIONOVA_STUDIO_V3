import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import {
  HelpCircle,
  Send,
  RefreshCw,
  Search,
  Eye,
  EyeOff,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'

export function EventQuestionsManager() {
  const { user } = useAuth()
  const [questions, setQuestions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedQ, setSelectedQ] = useState<any | null>(null)
  const [answerText, setAnswerText] = useState('')
  const [isPublicFaq, setIsPublicFaq] = useState(true)
  const [answering, setAnswering] = useState(false)
  const [moderating, setModerating] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'answered' | 'faq'>('all')

  const loadQuestions = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/admin/events/questions')
      const data = await res.json()
      if (Array.isArray(data)) {
        setQuestions(data)
        if (selectedQ) {
          const updated = data.find((q: any) => q.id === selectedQ.id)
          setSelectedQ(updated || null)
        }
      }
    } catch (err: any) {
      toast.error('خطا در دریافت سوالات رویدادها: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadQuestions()
  }, [])

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedQ || !answerText.trim()) return

    setAnswering(true)
    try {
      const res = await apiFetch(`/api/admin/events/questions/${selectedQ.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answer: answerText.trim(),
          isPublicFaq,
          answeredBy: user?.name || 'کمیته علمی بایونوا',
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'خطا در ثبت پاسخ')

      toast.success('پاسخ ثبت گردید و برای دانش‌پژوه ارسال شد.')
      setSelectedQ(data.question)
      setAnswerText(data.question.answer || '')
      void loadQuestions()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setAnswering(false)
    }
  }

  const handleToggleFaq = async (q: any) => {
    setModerating(true)
    try {
      const res = await apiFetch(`/api/admin/events/questions/${q.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublicFaq: !q.isPublicFaq }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'تغییر وضعیت انتشار انجام نشد.')
      setSelectedQ(data.question)
      setIsPublicFaq(Boolean(data.question.isPublicFaq))
      toast.success(data.question.isPublicFaq ? 'سوال در بخش پرسش‌های متداول رویداد منتشر شد.' : 'سوال از نمایش عمومی مخفی شد.')
      void loadQuestions()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setModerating(false)
    }
  }

  const handleDeleteQuestion = async (q: any) => {
    const ok = await confirmAction('این پرسش حذف و به سطل بازیافت منتقل شود؟', {
      title: 'حذف پرسش رویداد',
      confirmLabel: 'بله، حذف شود',
    })
    if (!ok) return
    setModerating(true)
    try {
      const res = await apiFetch(`/api/admin/events/questions/${q.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'حذف پرسش انجام نشد.')
      }
      toast.success('پرسش به سطل بازیافت منتقل شد.')
      setSelectedQ(null)
      setAnswerText('')
      void loadQuestions()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setModerating(false)
    }
  }

  const pendingCount = questions.filter((q) => q.status !== 'answered' && !q.answer).length

  const filteredQuestions = questions.filter((q) => {
    if (statusFilter === 'pending' && (q.status === 'answered' || q.answer)) return false
    if (statusFilter === 'answered' && q.status !== 'answered') return false
    if (statusFilter === 'faq' && !q.isPublicFaq) return false
    if (!searchTerm.trim()) return true
    const s = searchTerm.toLowerCase()
    return (
      q.question?.toLowerCase().includes(s) ||
      q.eventTitle?.toLowerCase().includes(s) ||
      q.userName?.toLowerCase().includes(s)
    )
  })

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-black text-navy dark:text-white flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-primary" />
            پرسش‌های ارسالی دانش‌پژوهان پیرامون رویدادهای زنده
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            پاسخ‌گویی، انتشار یا مخفی‌سازی در FAQ صفحه رویداد، و حذف موارد نامرتبط ({pendingCount.toLocaleString('fa-IR')} مورد منتظر پاسخ)
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadQuestions()}
          disabled={loading}
          className="text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ml-1.5 ${loading ? 'animate-spin' : ''}`} />
          به‌روزرسانی
        </Button>
      </div>

      {/* Filter Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
          {(
            [
              ['all', `همه (${questions.length.toLocaleString('fa-IR')})`],
              ['pending', `منتظر پاسخ (${pendingCount.toLocaleString('fa-IR')})`],
              ['answered', 'پاسخ‌داده‌شده'],
              ['faq', 'منتشرشده در FAQ'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-md px-3 py-1.5 font-semibold transition-colors whitespace-nowrap ${
                statusFilter === key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Questions list */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="جستجو در سوالات و دوره‌ها..."
              className="h-9 pr-8 text-xs bg-white dark:bg-slate-900"
            />
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredQuestions.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6">
                هیچ سوالی مطابق با فیلتر یافت نشد.
              </div>
            ) : (
              filteredQuestions.map((q) => {
                const isSelected = selectedQ?.id === q.id
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setSelectedQ(q)
                      setAnswerText(q.answer || '')
                      setIsPublicFaq(q.isPublicFaq ?? true)
                    }}
                    className={`w-full p-3.5 rounded-xl border text-right cursor-pointer transition-all ${
                      isSelected
                        ? 'border-primary bg-primary/5 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <span className="text-[11px] text-primary font-bold truncate">{q.eventTitle}</span>
                      <span
                        className={`text-[11px] font-bold shrink-0 ${
                          q.status === 'answered'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {q.status === 'answered' ? 'پاسخ‌داده‌شده' : 'در انتظار پاسخ'}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-navy dark:text-white line-clamp-2 my-1">
                      {q.question}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {q.userName}
                        {q.isPublicFaq ? ' · عمومی (FAQ)' : ''}
                      </span>
                      <span className="tabular-nums">{new Date(q.createdAt).toLocaleDateString('fa-IR')}</span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Question Details & Answer Composer */}
        <div className="lg:col-span-7">
          {selectedQ ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-primary font-bold">دوره: {selectedQ.eventTitle}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={moderating}
                      onClick={() => void handleToggleFaq(selectedQ)}
                      className="h-8 gap-1.5 text-[11px]"
                    >
                      {selectedQ.isPublicFaq ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>مخفی از FAQ</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>انتشار در FAQ</span>
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={moderating}
                      onClick={() => void handleDeleteQuestion(selectedQ)}
                      className="h-8 gap-1 text-[11px] border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </Button>
                  </div>
                </div>
                <div className="text-sm font-bold text-navy dark:text-white leading-relaxed bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  «{selectedQ.question}»
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <span>نام دانش‌پژوه: {selectedQ.userName}</span>
                  {selectedQ.userEmail && <span dir="ltr" className="font-mono">{selectedQ.userEmail}</span>}
                </div>
              </div>

              {selectedQ.answer && (
                <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 p-3.5 rounded-lg text-xs space-y-1">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                    <span>پاسخ فعلی ثبت‌شده:</span>
                    <span className="text-[11px] opacity-75 font-normal">توسط {selectedQ.answeredBy}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {selectedQ.answer}
                  </p>
                </div>
              )}

              {/* Form to submit or update reply */}
              <form onSubmit={handleReply} className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {selectedQ.answer ? 'ویرایش یا به‌روزرسانی پاسخ استادها:' : 'پاسخ تخصصی استاد / پشتیبان:'}
                </label>
                <Textarea
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="پاسخ کامل، علمی و شفاف خود را درج کنید..."
                  rows={4}
                  className="text-xs bg-slate-50 dark:bg-slate-950"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={isPublicFaq}
                      onChange={(e) => setIsPublicFaq(e.target.checked)}
                      className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4"
                    />
                    <span>انتشار به عنوان سوال متداول عمومی (FAQ) در صفحه رویداد</span>
                  </label>

                  <Button
                    type="submit"
                    disabled={answering || !answerText.trim()}
                    className="text-xs bg-primary text-white hover:bg-primary/90"
                  >
                    <Send className={`h-3.5 w-3.5 ml-1.5 ${answering ? 'animate-spin' : ''}`} />
                    {answering ? 'در حال ثبت...' : 'ثبت و ارسال پاسخ'}
                  </Button>
                </div>
              </form>
            </div>
          ) : (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 text-xs p-8 text-center">
              <HelpCircle className="h-10 w-10 mb-2 text-slate-300 dark:text-slate-600" />
              برای مشاهده جزئیات سوال، پاسخ‌گویی یا مدیریت نمایش آن، یکی از پرسش‌ها را انتخاب کنید.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
