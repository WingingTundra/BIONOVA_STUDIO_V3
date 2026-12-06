import { useState } from 'react'
import { apiJson } from '@/lib/api'
import { canAdmin } from '@/lib/adminPermissions'
import { downloadExcelWorkbook, downloadSingleSheetExcel } from '@/lib/excelExport'
import { toast } from 'sonner'
import {
  BellRing,
  BookOpen,
  Calendar,
  CreditCard,
  Download,
  FileSpreadsheet,
  Headphones,
  Loader2,
  ShieldAlert,
  Users,
} from 'lucide-react'

function todayStamp() {
  return new Date().toISOString().slice(0, 10)
}

export function DataExportCenter({ currentUser }: { currentUser: any }) {
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const isSuperAdmin = currentUser?.role === 'superadmin'
  const canEvents = isSuperAdmin || canAdmin(currentUser, 'events') || canAdmin(currentUser, 'finance')
  const canFinance = isSuperAdmin || canAdmin(currentUser, 'finance')
  const canSupport = isSuperAdmin || canAdmin(currentUser, 'support')
  const canSecurity = isSuperAdmin || canAdmin(currentUser, 'analytics')
  const canContent = isSuperAdmin || canAdmin(currentUser, 'content')
  const canMessaging = isSuperAdmin || canAdmin(currentUser, 'messaging')

  const exportEventsFull = async () => {
    setBusyKey('events')
    try {
      const data = await apiJson('/api/admin/exports/events-full')
      const sheets = [
        {
          name: 'فهرست رویدادها',
          columns: [
            { key: 'title', header: 'عنوان رویداد / دوره', width: 220 },
            { key: 'status', header: 'وضعیت', width: 120 },
            { key: 'format', header: 'نحوه برگزاری', width: 120 },
            { key: 'instructor', header: 'مدرس', width: 140 },
            { key: 'startsAt', header: 'تاریخ شروع', width: 140 },
            { key: 'capacity', header: 'ظرفیت', width: 85, type: 'Number' as const },
            { key: 'confirmedCount', header: 'ثبت‌نام قطعی', width: 100, type: 'Number' as const },
            { key: 'pendingCount', header: 'در انتظار پرداخت', width: 105, type: 'Number' as const },
            { key: 'waitlistCount', header: 'لیست انتظار', width: 95, type: 'Number' as const },
            { key: 'presentCount', header: 'حاضران ثبت‌شده', width: 105, type: 'Number' as const },
            ...(data.canViewFinance
              ? [{ key: 'priceAmount', header: 'شهریه (تومان)', width: 115, type: 'Number' as const }]
              : []),
          ],
          rows: data.events || [],
        },
        {
          name: 'ثبت‌نام‌کنندگان رویدادها',
          columns: [
            { key: 'eventTitle', header: 'عنوان رویداد', width: 200 },
            { key: 'orderId', header: 'کد سفارش', width: 130 },
            { key: 'name', header: 'نام و نام خانوادگی', width: 160 },
            { key: 'email', header: 'ایمیل', width: 190 },
            { key: 'phone', header: 'شماره تماس', width: 125 },
            { key: 'major', header: 'رشته تحصیلی', width: 130 },
            { key: 'educationLevel', header: 'مقطع', width: 110 },
            { key: 'status', header: 'وضعیت ثبت‌نام', width: 130 },
            { key: 'attendanceMode', header: 'نوع حضور', width: 100 },
            { key: 'registeredAt', header: 'تاریخ ثبت‌نام', width: 140 },
            ...(data.canViewFinance
              ? [{ key: 'amount', header: 'مبلغ (تومان)', width: 110, type: 'Number' as const }]
              : []),
          ],
          rows: data.registrations || [],
        },
        {
          name: 'لیست انتظار',
          columns: [
            { key: 'eventTitle', header: 'عنوان رویداد', width: 200 },
            { key: 'userName', header: 'نام کاربر', width: 160 },
            { key: 'userEmail', header: 'ایمیل', width: 190 },
            { key: 'userPhone', header: 'شماره تماس', width: 130 },
            { key: 'createdAt', header: 'تاریخ ثبت', width: 140 },
          ],
          rows: data.waitlist || [],
        },
        {
          name: 'حضور و غیاب',
          columns: [
            { key: 'eventTitle', header: 'عنوان رویداد', width: 200 },
            { key: 'userName', header: 'نام شرکت‌کننده', width: 160 },
            { key: 'userEmail', header: 'ایمیل', width: 185 },
            { key: 'sessionName', header: 'جلسه', width: 150 },
            { key: 'status', header: 'وضعیت حضور', width: 110 },
            { key: 'date', header: 'تاریخ', width: 140 },
          ],
          rows: data.attendance || [],
        },
      ]
      downloadExcelWorkbook(`bionova-events-report-${todayStamp()}.xls`, sheets)
      toast.success('فایل اکسل جامع رویدادها (۴ شیت) با موفقیت دانلود شد.')
    } catch (e: any) {
      toast.error(e.message || 'خطا در تولید خروجی اکسل رویدادها')
    } finally {
      setBusyKey(null)
    }
  }

  const exportMembers = async () => {
    setBusyKey('members')
    try {
      const users = await apiJson('/api/admin/users')
      const list = Array.isArray(users) ? users : []
      const roleLabel = (r: string) => (r === 'superadmin' ? 'مدیر کل' : r === 'admin' ? 'ادمین' : 'کاربر / دانشجو')
      const columns = [
        { key: 'name', header: 'نام و نام خانوادگی', width: 170 },
        { key: 'email', header: 'ایمیل', width: 200 },
        { key: 'phone', header: 'شماره موبایل', width: 125 },
        { key: 'role', header: 'نقش', width: 110, value: (u: any) => roleLabel(u.role) },
        { key: 'title', header: 'سمت / عنوان', width: 140 },
        { key: 'major', header: 'رشته', width: 130 },
        { key: 'educationLevel', header: 'مقطع', width: 110 },
        {
          key: 'status',
          header: 'وضعیت حساب',
          width: 110,
          value: (u: any) => (u.disabled ? 'غیرفعال' : u.accessLimit === 'suspended' ? 'معلق' : u.mustChangePassword ? 'نیاز به تغییر رمز' : 'فعال'),
        },
        { key: 'lastLoginIp', header: 'آخرین IP ورود', width: 130 },
        { key: 'lastLoginAt', header: 'آخرین ورود', width: 145 },
        { key: 'createdAt', header: 'تاریخ عضویت', width: 145 },
      ]
      downloadExcelWorkbook(`bionova-members-${todayStamp()}.xls`, [
        { name: 'تمام اعضا', columns, rows: list },
        { name: 'مدیران و پرسنل', columns, rows: list.filter((u: any) => u.role === 'superadmin' || u.role === 'admin') },
        { name: 'حساب‌های محدود یا غیرفعال', columns, rows: list.filter((u: any) => u.disabled || u.accessLimit || u.mustChangePassword) },
      ])
      toast.success(`فایل اکسل اعضا (${list.length} حساب) با موفقیت دانلود شد.`)
    } catch (e: any) {
      toast.error(e.message || 'خطا در دریافت لیست اعضا')
    } finally {
      setBusyKey(null)
    }
  }

  const exportOrders = async () => {
    setBusyKey('orders')
    try {
      const orders = await apiJson('/api/orders')
      const list = Array.isArray(orders) ? orders : []
      const columns = [
        { key: 'id', header: 'کد سفارش', width: 140 },
        { key: 'serviceTitle', header: 'عنوان دوره / خدمت', width: 220 },
        { key: 'userName', header: 'نام کاربر', width: 155 },
        { key: 'userEmail', header: 'ایمیل', width: 185 },
        { key: 'userPhone', header: 'شماره تماس', width: 125 },
        {
          key: 'amountToman',
          header: 'مبلغ (تومان)',
          width: 120,
          type: 'Number' as const,
          value: (o: any) => Math.round((Number(o.amount) || 0) / 10),
        },
        { key: 'status', header: 'وضعیت سفارش', width: 140 },
        { key: 'paymentMethod', header: 'روش پرداخت', width: 120 },
        { key: 'createdAt', header: 'تاریخ ثبت', width: 145, value: (o: any) => o.createdAt || o.date || '' },
      ]
      downloadExcelWorkbook(`bionova-orders-${todayStamp()}.xls`, [
        { name: 'همه سفارش‌ها', columns, rows: list },
        { name: 'تأیید و پرداخت‌شده', columns, rows: list.filter((o: any) => ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status)) },
        { name: 'در انتظار بررسی', columns, rows: list.filter((o: any) => !['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status)) },
      ])
      toast.success(`فایل اکسل سفارش‌ها (${list.length} رکورد) دانلود شد.`)
    } catch (e: any) {
      toast.error(e.message || 'خطا در خروجی اکسل سفارش‌ها')
    } finally {
      setBusyKey(null)
    }
  }

  const exportSupport = async () => {
    setBusyKey('support')
    try {
      const [tickets, contacts] = await Promise.all([
        apiJson('/api/tickets').catch(() => []),
        apiJson('/api/admin/contact/messages').catch(() => []),
      ])
      const tList = Array.isArray(tickets) ? tickets : []
      const cList = Array.isArray(contacts) ? contacts : []
      downloadExcelWorkbook(`bionova-support-${todayStamp()}.xls`, [
        {
          name: 'تیکت‌های پشتیبانی',
          columns: [
            { key: 'id', header: 'شناسه', width: 130 },
            { key: 'subject', header: 'موضوع', width: 200 },
            { key: 'userName', header: 'کاربر', width: 150 },
            { key: 'userEmail', header: 'ایمیل', width: 185 },
            { key: 'status', header: 'وضعیت', width: 115 },
            { key: 'priority', header: 'اولویت', width: 100 },
            { key: 'createdAt', header: 'تاریخ ایجاد', width: 145 },
          ],
          rows: tList,
        },
        {
          name: 'پیام‌های تماس با ما',
          columns: [
            { key: 'name', header: 'نام فرستنده', width: 150 },
            { key: 'email', header: 'ایمیل', width: 185 },
            { key: 'phone', header: 'شماره تماس', width: 125 },
            { key: 'subject', header: 'موضوع', width: 170 },
            { key: 'message', header: 'متن پیام', width: 280 },
            { key: 'createdAt', header: 'تاریخ ارسال', width: 145 },
          ],
          rows: cList,
        },
      ])
      toast.success('فایل اکسل تیکت‌ها و پیام‌های تماس با موفقیت دانلود شد.')
    } catch (e: any) {
      toast.error(e.message || 'خطا در خروجی پشتیبانی')
    } finally {
      setBusyKey(null)
    }
  }

  const exportContent = async () => {
    setBusyKey('content')
    try {
      const data = await apiJson('/api/admin/exports/content')
      downloadExcelWorkbook(`bionova-content-${todayStamp()}.xls`, [
        {
          name: 'مقالات ریسرچ‌الرت',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'title', header: 'عنوان', width: 240 },
            { key: 'status', header: 'وضعیت', width: 110 },
            { key: 'sourceJournal', header: 'ژورنال منبع', width: 150 },
            { key: 'createdAt', header: 'تاریخ', width: 140 },
          ],
          rows: data.articles || [],
        },
        {
          name: 'محصولات آموزشی',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'title', header: 'عنوان محصول', width: 220 },
            { key: 'category', header: 'دسته‌بندی', width: 120 },
            { key: 'priceToman', header: 'قیمت (تومان)', width: 110, type: 'Number' as const },
            { key: 'published', header: 'وضعیت انتشار', width: 100 },
          ],
          rows: data.products || [],
        },
        {
          name: 'نوانوت‌ها و جزوات',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'title', header: 'عنوان جزوه', width: 220 },
            { key: 'category', header: 'دسته‌بندی', width: 130 },
            { key: 'presenter', header: 'تدوین‌کننده', width: 140 },
          ],
          rows: data.notes || [],
        },
        {
          name: 'پادکست‌ها',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'title', header: 'عنوان اپیزود', width: 220 },
            { key: 'presenter', header: 'گوینده', width: 140 },
            { key: 'season', header: 'فصل', width: 110 },
            { key: 'durationMinutes', header: 'مدت (دقیقه)', width: 100, type: 'Number' as const },
          ],
          rows: data.podcasts || [],
        },
        {
          name: 'دپارتمان‌ها و رشته‌ها',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'title', header: 'عنوان', width: 200 },
            { key: 'slug', header: 'نامک', width: 140 },
          ],
          rows: data.departments || [],
        },
      ])
      toast.success('فایل اکسل کامل محتوا و منابع آموزشی (۵ شیت) دانلود شد.')
    } catch (e: any) {
      toast.error(e.message || 'خطا در دریافت خروجی محتوا')
    } finally {
      setBusyKey(null)
    }
  }

  const exportMessaging = async () => {
    setBusyKey('messaging')
    try {
      const data = await apiJson('/api/admin/exports/messaging')
      downloadExcelWorkbook(`bionova-messaging-${todayStamp()}.xls`, [
        {
          name: 'اعلان‌های سامانه',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'title', header: 'عنوان اعلان', width: 200 },
            { key: 'message', header: 'متن پیام', width: 280 },
            { key: 'createdAt', header: 'تاریخ ارسال', width: 145 },
          ],
          rows: data.notifications || [],
        },
        {
          name: 'ارسال‌ها و پیامک‌ها',
          columns: [
            { key: 'id', header: 'شناسه', width: 120 },
            { key: 'channel', header: 'کانال', width: 110 },
            { key: 'recipient', header: 'گیرنده', width: 160 },
            { key: 'message', header: 'متن', width: 260 },
            { key: 'status', header: 'وضعیت', width: 110 },
            { key: 'createdAt', header: 'زمان', width: 145 },
          ],
          rows: data.dispatches || [],
        },
      ])
      toast.success('فایل اکسل اعلان‌ها و ارسال‌ها دانلود شد.')
    } catch (e: any) {
      toast.error(e.message || 'خطا در دریافت خروجی ارتباطات')
    } finally {
      setBusyKey(null)
    }
  }

  const exportSecurity = async () => {
    setBusyKey('security')
    try {
      const [audits, bansRes, clientErrRes] = await Promise.all([
        apiJson('/api/admin/audit-logs').catch(() => []),
        isSuperAdmin ? apiJson('/api/admin/security/ip-bans').catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
        apiJson('/api/admin/client-errors').catch(() => ({ items: [] })),
      ])
      const auditList = Array.isArray(audits) ? audits : audits?.items || []
      const banList = Array.isArray(bansRes?.items) ? bansRes.items : []
      const errList = Array.isArray(clientErrRes?.items) ? clientErrRes.items : []

      const sheets: any[] = [
        {
          name: 'لاگ عملیات سامانه',
          columns: [
            { key: 'timestamp', header: 'زمان', width: 155, value: (a: any) => a.timestamp || a.createdAt || '' },
            { key: 'action', header: 'نوع رویداد', width: 170 },
            {
              key: 'actor',
              header: 'انجام‌دهنده',
              width: 150,
              value: (a: any) => a.performedBy || a.actor || a.adminName || '',
            },
            { key: 'details', header: 'جزئیات', width: 280, value: (a: any) => a.details || a.target || '' },
            { key: 'ip', header: 'آدرس IP', width: 130 },
          ],
          rows: auditList,
        },
        {
          name: 'خطاهای کلاینت',
          columns: [
            { key: 'lastSeenAt', header: 'آخرین رخداد', width: 150 },
            { key: 'source', header: 'منبع', width: 120 },
            { key: 'route', header: 'مسیر صفحه', width: 160 },
            { key: 'occurrences', header: 'تعداد تکرار', width: 95, type: 'Number' as const },
            { key: 'message', header: 'پیام خطا', width: 280 },
          ],
          rows: errList,
        },
      ]
      if (isSuperAdmin) {
        sheets.push({
          name: 'IPهای مسدودشده',
          columns: [
            { key: 'ip', header: 'آدرس IP', width: 145 },
            { key: 'reason', header: 'دلیل مسدودسازی', width: 240 },
            { key: 'createdAt', header: 'تاریخ ثبت', width: 150 },
          ],
          rows: banList,
        })
      }
      downloadExcelWorkbook(`bionova-security-audit-${todayStamp()}.xls`, sheets)
      toast.success('فایل اکسل گزارش‌های امنیتی و خطاها با موفقیت دانلود شد.')
    } catch (e: any) {
      toast.error(e.message || 'خطا در خروجی امنیتی')
    } finally {
      setBusyKey(null)
    }
  }

  const exportQuickRegistrationsOnly = async () => {
    setBusyKey('events-reg-only')
    try {
      const data = await apiJson('/api/admin/exports/events-full')
      downloadSingleSheetExcel(
        `bionova-event-registrations-${todayStamp()}.xls`,
        'ثبت‌نام‌های رویدادها',
        [
          { key: 'eventTitle', header: 'رویداد', width: 200 },
          { key: 'name', header: 'نام شرکت‌کننده', width: 165 },
          { key: 'phone', header: 'موبایل', width: 125 },
          { key: 'email', header: 'ایمیل', width: 190 },
          { key: 'status', header: 'وضعیت', width: 130 },
          { key: 'attendanceMode', header: 'حالت شرکت', width: 105 },
          { key: 'registeredAt', header: 'زمان ثبت‌نام', width: 145 },
        ],
        data.registrations || []
      )
      toast.success('لیست ثبت‌نام‌کنندگان رویدادها در قالب اکسل دانلود شد.')
    } catch (e: any) {
      toast.error(e.message || 'خطا در دانلود ثبت‌نام‌ها')
    } finally {
      setBusyKey(null)
    }
  }

  const cards = [
    canEvents && {
      key: 'events',
      icon: Calendar,
      title: 'گزارش جامع رویدادها و دوره‌ها (۴ شیت اکسل)',
      desc: 'شامل فهرست کامل رویدادها و ظرفیت‌ها، لیست تمام ثبت‌نام‌کنندگان با اطلاعات تماس، لیست انتظار و جدول حضور و غیاب.',
      primaryLabel: 'دانلود اکسل ۴ شیت رویدادها',
      onPrimary: exportEventsFull,
      secondaryLabel: 'فقط لیست ثبت‌نام‌کنندگان',
      onSecondary: exportQuickRegistrationsOnly,
    },
    isSuperAdmin && {
      key: 'members',
      icon: Users,
      title: 'فهرست کامل اعضا، دانشجویان و مدیران',
      desc: 'شامل اطلاعات تماس، نقش کاربری، آخرین IP ورود، وضعیت حساب و تفکیک خودکار در ۳ شیت (همه اعضا، پرسنل، حساب‌های محدود).',
      primaryLabel: 'دانلود اکسل اعضا و پرسنل',
      onPrimary: exportMembers,
    },
    canFinance && {
      key: 'orders',
      icon: CreditCard,
      title: 'گزارش مالی سفارش‌ها و پرداخت‌ها (به تومان)',
      desc: 'شامل تمام سفارش‌های ثبت‌شده، مبلغ دقیق به تومان، روش پرداخت و تفکیک سفارش‌های قطعی‌شده و در انتظار بررسی.',
      primaryLabel: 'دانلود اکسل سفارش‌ها',
      onPrimary: exportOrders,
    },
    canSupport && {
      key: 'support',
      icon: Headphones,
      title: 'تیکت‌های پشتیبانی و پیام‌های تماس با ما',
      desc: 'گزارش ۲ شیت برای تحلیل درخواست‌های کاربران، زمان ثبت و وضعیت پاسخ‌گویی پشتیبانی.',
      primaryLabel: 'دانلود اکسل پشتیبانی',
      onPrimary: exportSupport,
    },
    canContent && {
      key: 'content',
      icon: BookOpen,
      title: 'بانک محتوا، مقالات، محصولات و جزوات (۵ شیت)',
      desc: 'خروجی کامل مقالات ریسرچ‌الرت، محصولات آموزشی، نوانوت‌ها، پادکست‌ها و دپارتمان‌ها.',
      primaryLabel: 'دانلود اکسل محتوا و منابع',
      onPrimary: exportContent,
    },
    canMessaging && {
      key: 'messaging',
      icon: BellRing,
      title: 'اعلان‌های سامانه و تاریخچه ارسال پیامک',
      desc: 'فهرست اعلان‌های ثبت‌شده در زنگوله سایت و پیامک‌ها/ارسال‌های گروهی.',
      primaryLabel: 'دانلود اکسل اطلاع‌رسانی',
      onPrimary: exportMessaging,
    },
    canSecurity && {
      key: 'security',
      icon: ShieldAlert,
      title: 'گزارش امنیتی، لاگ عملیات، خطاها و IPها',
      desc: 'خروجی اکسل چندشیت از تاریخچه عملیات مدیران (با نام انجام‌دهنده)، خطاهای مرورگر و فهرست IPهای مسدودشده.',
      primaryLabel: 'دانلود اکسل امنیتی و خطاها',
      onPrimary: exportSecurity,
    },
  ].filter(Boolean) as Array<{
    key: string
    icon: any
    title: string
    desc: string
    primaryLabel: string
    onPrimary: () => Promise<void>
    secondaryLabel?: string
    onSecondary?: () => Promise<void>
  }>

  return (
    <div className="space-y-6" dir="rtl">
      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold mb-1">
            <FileSpreadsheet className="w-4 h-4" />
            <span>خروجی استاندارد اکسل فارسی (RTL · چندشیت · محافظت‌شده در برابر تزریق فرمول)</span>
          </div>
          <h2 className="text-xl font-black text-foreground">مرکز خروجی اکسل و گزارش‌های مدیریتی</h2>
          <p className="text-xs text-muted-foreground mt-1">
            تمام فایل‌ها با پشتیبانی کامل از حروف فارسی، چیدمان راست‌به‌چپ، سرتیتر ثابت (Freeze Pane) و بدون به هم ریختگی در Microsoft Excel و Google Sheets باز می‌شوند.
          </p>
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
          برای حساب شما هنوز حوزه‌ای برای خروجی اکسل فعال نشده است.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {cards.map((card) => {
            const Icon = card.icon
            const isBusy = busyKey === card.key
            return (
              <div
                key={card.key}
                className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-black text-foreground">{card.title}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{card.desc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => void card.onPrimary()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                  >
                    {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    {card.primaryLabel}
                  </button>
                  {card.secondaryLabel && card.onSecondary && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => void card.onSecondary!()}
                      className="px-3.5 py-2 rounded-xl border border-border hover:bg-secondary/60 text-foreground text-xs font-bold disabled:opacity-50"
                    >
                      {card.secondaryLabel}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
