import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import {
  Mail,
  MapPin,
  Phone,
  Clock,
  Send,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  AlertCircle
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { site as defaultSite } from '@/data/site'

export default function Contact() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
    hp_code: '' // Honeypot field for bot mitigation
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [contactDetails, setContactDetails] = useState(defaultSite.contact)

  useEffect(() => {
    apiFetch('/api/site/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.contact) {
          setContactDetails(data.contact)
        }
      })
      .catch(() => {})
  }, [])

  const handleChange =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Bot trap check
    if (form.hp_code) {
      toast.success('پیام شما با موفقیت ثبت شد.')
      setSubmitted(true)
      return
    }

    if (!form.name.trim() || form.name.trim().length < 2) {
      return toast.error('لطفاً نام و نام خانوادگی خود را به صورت کامل وارد نمایید.')
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(form.email.trim())) {
      return toast.error('لطفاً یک آدرس ایمیل معتبر وارد کنید (مانند user@example.com).')
    }

    if (!form.message.trim() || form.message.trim().length < 10) {
      return toast.error('متن پیام شما باید حداقل شامل ۱۰ کاراکتر باشد.')
    }

    setSubmitting(true)
    try {
      const res = await apiFetch('/api/contact/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          subject: form.subject.trim() || 'درخواست مشاوره / پیام عمومی',
          message: form.message.trim(),
          hp_code: form.hp_code
        })
      })

      const data = await res.json()

      if (res.ok) {
        toast.success('پیام شما با موفقیت ثبت شد و به کارشناسان بایونوا ارجاع گردید 🎉')
        setSubmitted(true)
        setForm({
          name: '',
          email: '',
          phone: '',
          subject: '',
          message: '',
          hp_code: ''
        })
      } else {
        toast.error(data.error || 'خطا در ثبت پیام. لطفاً دوباره تلاش کنید.')
      }
    } catch {
      toast.error('خطای شبکه در ارتباط با سرور. لطفاً اتصال اینترنت خود را بررسی فرمایید.')
    } finally {
      setSubmitting(false)
    }
  }

  const infoList = [
    { icon: Mail, label: 'پست الکترونیکی رسمی', value: contactDetails.email, ltr: true },
    { icon: Phone, label: 'تلفن تماس و پشتیبانی', value: contactDetails.phone },
    { icon: Clock, label: 'ساعات کاری و پاسخ‌گویی', value: contactDetails.hours },
    { icon: MapPin, label: 'نشانی', value: contactDetails.address || 'مشهد' }
  ]

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <PageHeader
        no="05"
        titleEn="Contact & Collaboration"
        title="تماس با شرکت آینده‌سازان زیست‌پژوه"
        description="سوال، پیشنهاد پژوهشی، همکاری دانشگاهی یا درخواست مشاوره اختصاصی دارید؟ در سریع‌ترین زمان پاسخگوی شما هستیم."
      />

      <div className="container-x grid gap-12 py-14 lg:grid-cols-[1.4fr_1fr]">
        {/* Contact Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-10">
          <div className="mb-6 border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="text-xl font-bold text-navy dark:text-white">ارسال پیام مستقیم</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              پیام‌های دریافتی مستقیماً در کارتابل پشتیبانی و مدیریت علمی بررسی می‌شوند.
            </p>
          </div>

          {submitted ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-navy dark:text-white">
                پیام شما با موفقیت دریافت شد
              </h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                کارشناسان بایونوا پیام شما را بررسی کرده و در کمتر از ۲۴ ساعت کاری از طریق ایمیل یا تماس تلفنی پاسخ خواهند داد.
              </p>
              <Button
                onClick={() => setSubmitted(false)}
                variant="outline"
                size="sm"
                className="mt-6 text-xs font-bold"
              >
                ارسال پیام دیگر
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              {/* Invisible Honeypot Field */}
              <input
                type="text"
                name="hp_code"
                value={form.hp_code}
                onChange={handleChange('hp_code')}
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    نام و نام خانوادگی <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="name"
                    required
                    placeholder="مثال: دکتر آریا رضوی"
                    value={form.name}
                    onChange={handleChange('name')}
                    className="h-10 text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    ایمیل معتبر <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    dir="ltr"
                    placeholder="name@example.com"
                    value={form.email}
                    onChange={handleChange('email')}
                    className="h-10 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    شماره تماس (جهت پیگیری)
                  </Label>
                  <Input
                    id="phone"
                    dir="ltr"
                    placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                    value={form.phone}
                    onChange={handleChange('phone')}
                    className="h-10 text-xs font-mono"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="subject" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    موضوع پیام
                  </Label>
                  <Input
                    id="subject"
                    placeholder="همکاری آموزشی / مشاوره مقاله / پشتیبانی"
                    value={form.subject}
                    onChange={handleChange('subject')}
                    className="h-10 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="message" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  متن پیام شما <span className="text-rose-500">*</span>
                </Label>
                <Textarea
                  id="message"
                  required
                  rows={6}
                  placeholder="توضیحات کامل درخواست یا سوال خود را اینجا یادداشت فرمایید..."
                  value={form.message}
                  onChange={handleChange('message')}
                  className="text-xs leading-relaxed"
                />
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full gap-2 bg-navy py-2.5 font-bold text-white hover:bg-navy/90 dark:bg-primary dark:hover:bg-primary/90"
              >
                {submitting ? (
                  <span>در حال ارسال پیام...</span>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>ارسال پیام به بایونوا</span>
                  </>
                )}
              </Button>
            </form>
          )}
        </div>

        {/* Contact Info Sidebar */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-6 text-sm font-bold text-navy dark:text-white">
              اطلاعات ارتباطی بایونوا
            </h3>
            <ul className="space-y-5">
              {infoList.map(({ icon: Icon, label, value, ltr }) => (
                <li key={label} className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary dark:bg-slate-800">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                    <p
                      className="mt-0.5 text-xs font-semibold text-navy dark:text-white leading-relaxed"
                      dir={ltr ? 'ltr' : undefined}
                    >
                      {value}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 font-bold text-navy dark:text-white text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>پشتیبانی امن و بدون اسپم</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              ارسال پیام‌ها از طریق اتصال امن SSL و سیستم فیلترینگ هوشمند محافظت می‌شود و هیچ‌گونه اطلاعات هویتی شما افشا نخواهد شد.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
