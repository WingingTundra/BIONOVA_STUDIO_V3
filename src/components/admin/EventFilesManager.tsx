import { apiJson } from '@/lib/api'
import { apiFetch } from '@/lib/api'
import React, { useState } from 'react'
import {
  FileText,
  FileCode,
  Upload,
  Plus,
  Trash2,
  Download,
  Calendar,
  Layers,
  Sparkles,
  CheckCircle2,
  Clock,
  ExternalLink,
  Presentation,
  BookOpen
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import type { ManagedCourse, EventSessionFile } from '@/lib/content'

interface EventFilesManagerProps {
  courses: ManagedCourse[]
  selectedCourseId?: string
  onRefresh: () => void
}

export function EventFilesManager({ courses, selectedCourseId, onRefresh }: EventFilesManagerProps) {
  const [activeCourseId, setActiveCourseId] = useState<string>(
    selectedCourseId || (courses.length > 0 ? courses[0].id : '')
  )

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0]

  // Form state for adding new session file
  const [showAddForm, setShowAddForm] = useState(false)
  const [fileTitle, setFileTitle] = useState('')
  const [sessionNum, setSessionNum] = useState<number>(1)
  const [sessionTitle, setSessionTitle] = useState('جلسه ۱')
  const [fileType, setFileType] = useState<'pdf' | 'pptx' | 'docx' | 'zip' | 'other'>('pdf')
  const [fileName, setFileName] = useState('')
  const [fileSize, setFileSize] = useState('3.5 MB')
  const [fileUrl, setFileUrl] = useState('')
  const [releaseTiming, setReleaseTiming] = useState<'before_event' | 'during_session' | 'after_event'>('before_event')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    if (file.size > 100 * 1024 * 1024) return toast.error('حجم فایل باید حداکثر ۱۰۰ مگابایت باشد.');
    try {
      const response=await apiFetch(`/api/uploads/file?name=${encodeURIComponent(file.name)}`,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file});const uploaded=await response.json();if(!response.ok)throw new Error(uploaded.error||'آپلود ناموفق بود.');
      setFileName(uploaded.fileName); setFileUrl(uploaded.url); setFileSize(`${Math.ceil(uploaded.fileSize / 1024)} KB`);
      const extension = file.name.split('.').pop()?.toLowerCase(); setFileType(['pdf','pptx','docx','zip'].includes(extension || '') ? extension as any : 'other');
      toast.success('فایل در سرور بارگذاری شد. برای افزودن به جلسه، فرم را ذخیره کنید.');
    } catch(error) { toast.error(error instanceof Error ? error.message : 'بارگذاری انجام نشد.'); }
  }

  // Quick preset templates for common materials (Storage-Light: requires external HTTPS link or manual upload)
  const handleApplyPreset = (type: 'pdf_pamphlet' | 'pptx_slides' | 'docx_template') => {
    if (type === 'pdf_pamphlet') {
      setFileTitle('کتابچه جامع و رفرنس آموزشی جلسه')
      setFileType('pdf')
      setFileName('Session_Handbook.pdf')
      setFileSize('4.8 MB')
      setReleaseTiming('before_event')
    } else if (type === 'pptx_slides') {
      setFileTitle('اسلایدهای پرزنتیشن و پاورپوینت تدریس')
      setFileType('pptx')
      setFileName('Session_Slides.pptx')
      setFileSize('12.4 MB')
      setReleaseTiming('during_session')
    } else if (type === 'docx_template') {
      setFileTitle('تمپلیت و قالب ورد کاربردی تکالیف پژوهشی')
      setFileType('docx')
      setFileName('Research_Workbook.docx')
      setFileSize('1.1 MB')
      setReleaseTiming('after_event')
    }
  }

  const handleAddFile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeCourse) return
    if (!fileTitle.trim()) {
      toast.error('عنوان کتابچه یا فایل را وارد کنید.')
      return
    }

    const finalUrl = fileUrl.trim()
    if (!finalUrl) {
      toast.error('لطفاً لینک امن HTTPS خارجی (مانند گوگل درایو) را وارد کنید یا یک فایل از دستگاه انتخاب نمایید.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await apiFetch(`/api/admin/events/${activeCourse.id}/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: fileTitle.trim(),
          sessionNumber: sessionNum,
          sessionTitle: sessionTitle.trim() || `جلسه ${sessionNum}`,
          fileType,
          fileName: fileName.trim() || `${fileTitle.trim()}.${fileType}`,
          fileSize: fileSize.trim() || '2.5 MB',
          fileUrl: finalUrl,
          releaseTiming
        })
      })

      const data = await res.json()
      if (res.ok) {
        toast.success('فایل تکمیلی با موفقیت ثبت شد و نوتیفیکیشن برای کاربران ارسال گردید.')
        setFileTitle('')
        setFileName('')
        setFileUrl('')
        setShowAddForm(false)
        onRefresh()
      } else {
        toast.error(data.error || 'خطا در ثبت فایل')
      }
    } catch {
      toast.error('خطای شبکه در ذخیره فایل')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteFile = async (fileId: string) => {
    if (!activeCourse) return
    if (!(await confirmAction('آیا از حذف این فایل تکمیلی اطمینان دارید؟', { title: 'حذف فایل تکمیلی', confirmLabel: 'بله، حذف شود' }))) return

    try {
      const res = await apiFetch(`/api/admin/events/${activeCourse.id}/files/${fileId}`, {
        method: 'DELETE'
      })
      if (res.ok) {
        toast.success('فایل با موفقیت حذف گردید.')
        onRefresh()
      } else {
        toast.error('خطا در حذف فایل')
      }
    } catch {
      toast.error('خطای شبکه')
    }
  }

  const currentFiles: EventSessionFile[] = activeCourse?.sessionFiles || []

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white shadow-md">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-navy dark:text-white">
                مدیریت کتابچه‌ها، اسلایدها و فایل‌های تکمیلی رویدادها
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                بارگذاری فایل‌های PDF، اسلایدهای پاورپوینت و تمپلیت‌های ورد برای رویدادهای چندجلسه‌ای (۱ تا ۱۰ جلسه) همراه با ارسال خودکار نوتیفیکیشن
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => setShowAddForm(!showAddForm)}
            className="gap-2 bg-navy font-extrabold text-white hover:bg-navy/90 shadow"
          >
            <Plus className="h-4 w-4" />
            {showAddForm ? 'بستن فرم آپلود' : 'افزودن کتابچه / اسلاید جدید'}
          </Button>
        </div>

        {/* Course Tabs Selector */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
          <span className="text-xs font-bold text-slate-500 ml-2">انتخاب رویداد:</span>
          {courses.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setActiveCourseId(c.id)
                setShowAddForm(false)
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                activeCourseId === c.id
                  ? 'bg-navy text-white shadow-md dark:bg-primary dark:text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {c.title}
              <span className="mr-1.5 rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] font-mono">
                {c.sessionFiles?.length || 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Add New File Form Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleAddFile}
          className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-6 shadow-md dark:border-indigo-900/50 dark:bg-indigo-950/20 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-indigo-100 dark:border-indigo-900/50 pb-3">
            <h3 className="font-extrabold text-sm text-navy dark:text-white flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" />
              بارگذاری فایل و کتابچه برای «{activeCourse?.title}»
            </h3>
            {/* Quick preset buttons */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 text-[11px]">قالب سریع:</span>
              <button
                type="button"
                onClick={() => handleApplyPreset('pdf_pamphlet')}
                className="rounded bg-white px-2 py-0.5 font-bold text-rose-700 shadow-xs border border-slate-200 text-[11px] dark:bg-slate-900 dark:border-slate-700 dark:text-rose-300"
              >
                کتابچه PDF
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('pptx_slides')}
                className="rounded bg-white px-2 py-0.5 font-bold text-amber-700 shadow-xs border border-slate-200 text-[11px] dark:bg-slate-900 dark:border-slate-700 dark:text-amber-300"
              >
                اسلاید PPTX
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('docx_template')}
                className="rounded bg-white px-2 py-0.5 font-bold text-blue-700 shadow-xs border border-slate-200 text-[11px] dark:bg-slate-900 dark:border-slate-700 dark:text-blue-300"
              >
                ورد DOCX
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                عنوان کتابچه / فایل:
              </label>
              <Input
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                placeholder="مثلاً: راهنمای گام‌به‌گام سرچ PubMed"
                className="bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                شماره جلسه (برای دوره‌های چندجلسه‌ای):
              </label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={sessionNum}
                  onChange={(e) => {
                    const n = Number(e.target.value) || 1
                    setSessionNum(n)
                    setSessionTitle(`جلسه ${n}`)
                  }}
                  className="bg-white dark:bg-slate-900 text-xs w-24 font-mono"
                />
                <Input
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  placeholder="عنوان جلسه (مثلاً: جلسه ۱)"
                  className="bg-white dark:bg-slate-900 text-xs flex-1"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">فرمت فایل:</label>
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as any)}
                className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="pdf">کتابچه یا جزوه PDF (Adobe Acrobat)</option>
                <option value="pptx">اسلایدهای ارائه PowerPoint (.pptx)</option>
                <option value="docx">سند و تمپلیت Word (.docx)</option>
                <option value="zip">آرشیو فشرده Zip (داده‌ها و نرم‌افزارها)</option>
                <option value="other">سایر فرمت‌ها</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                زمان‌بندی انتشار برای دانشجو:
              </label>
              <select
                value={releaseTiming}
                onChange={(e) => setReleaseTiming(e.target.value as any)}
                className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="before_event">قبل از آغاز جلسه (پیش‌مطالعه)</option>
                <option value="during_session">حین برگزاری وبینار / کلاس</option>
                <option value="after_event">پس از پایان جلسه (تمرین و جمع‌بندی)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">انتخاب فایل از سیستم (Upload):</label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                  accept=".pdf,.pptx,.docx,.zip"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-10 text-xs font-bold gap-1.5 border-dashed border-primary/50 hover:border-primary bg-white dark:bg-slate-900"
                >
                  <Upload className="h-3.5 w-3.5 text-primary" />
                  <span>انتخاب فایل از حافظه دستگاه...</span>
                </Button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">نام فایل و پسوند:</label>
              <Input
                dir="ltr"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Session_01_Handbook.pdf"
                className="bg-white dark:bg-slate-900 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">حجم فایل:</label>
              <Input
                dir="ltr"
                value={fileSize}
                onChange={(e) => setFileSize(e.target.value)}
                placeholder="4.2 MB"
                className="bg-white dark:bg-slate-900 text-xs font-mono"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                یا لینک امن خارجی HTTPS (مانند گوگل درایو بدون اشغال حافظه سرور):
              </label>
              <Input
                type="url"
                dir="ltr"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view"
                className="bg-white dark:bg-slate-900 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddForm(false)}>
              انصراف
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-2 bg-emerald-600 font-extrabold text-white hover:bg-emerald-700"
            >
              {isSubmitting ? 'در حال ثبت...' : 'تأیید و ارسال به پنل دانشجویان'}
            </Button>
          </div>
        </form>
      )}

      {/* Files List Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-extrabold text-navy dark:text-white">
              فهرست فایل‌های ثبت‌شده برای «{activeCourse?.title}»
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              دانشجویان ثبت‌نام‌شده می‌توانند این فایل‌ها را در داشبورد خود مشاهده و دانلود نمایند.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {currentFiles.length} فایل در دسترس
          </span>
        </div>

        {currentFiles.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground space-y-3">
            <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
            <p>هنوز فایل تکمیلی یا کتابچه‌ای برای این رویداد اضافه نشده است.</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAddForm(true)}
              className="gap-2 font-bold text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              بارگذاری اولین فایل تکمیلی
            </Button>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {currentFiles.map((file) => (
              <div
                key={file.id}
                className="py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 px-3 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-extrabold text-white ${
                      file.fileType === 'pdf'
                        ? 'bg-rose-600'
                        : file.fileType === 'pptx'
                        ? 'bg-amber-600'
                        : file.fileType === 'docx'
                        ? 'bg-blue-600'
                        : 'bg-indigo-600'
                    }`}
                  >
                    {file.fileType.toUpperCase()}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {file.sessionTitle || `جلسه ${file.sessionNumber || 1}`}
                      </span>
                      <h4 className="text-xs font-extrabold text-navy dark:text-white">{file.title}</h4>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="font-mono text-slate-500" dir="ltr">
                        {file.fileName}
                      </span>
                      <span>·</span>
                      <span className="font-mono">{file.fileSize || '2.5 MB'}</span>
                      <span>·</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                        {file.releaseTiming === 'before_event'
                          ? 'مطالعه قبل از جلسه'
                          : file.releaseTiming === 'during_session'
                          ? 'ارائه حین کلاس'
                          : 'جمع‌بندی بعد از جلسه'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="gap-1.5 text-xs font-bold border-slate-300 dark:border-slate-700"
                  >
                    {file.fileUrl.startsWith('http') ? (
                      <a href={file.fileUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5 text-primary" />
                        مشاهده لینک
                      </a>
                    ) : (
                      <a href={file.fileUrl} download={file.fileName} target="_blank" rel="noopener noreferrer">
                        <Download className="h-3.5 w-3.5 text-primary" />
                        دریافت فایل
                      </a>
                    )}
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeleteFile(file.id)}
                    className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
