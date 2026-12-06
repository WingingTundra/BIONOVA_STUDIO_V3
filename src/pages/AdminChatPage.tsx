import React from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { BionovaLoader } from '@/components/BionovaLoader'
import {
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  Clock,
  Sparkles,
  Users,
  HardDrive
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminChatWidget } from '@/components/admin/AdminChatWidget'
import { useAuth } from '@/context/AuthContext'

export default function AdminChatPage() {
  const { user, authReady } = useAuth()
  const navigate = useNavigate()

  const isStaff = user?.isStaff || user?.role === 'admin' || user?.role === 'superadmin'

  if (!authReady && !user) return <BionovaLoader />
  if (!user || !isStaff) return <Navigate to="/login" replace />

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50/70 dark:bg-slate-950 py-8 transition-colors">
      <div className="container-x max-w-6xl">
        {/* Navigation Breadcrumb / Top Bar */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin')}
              className="gap-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowRight className="h-4 w-4" />
              <span>بازگشت به پیشخوان مدیریت پرسنل</span>
            </Button>
            <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block" />
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Link to="/admin" className="hover:text-primary transition-colors">
                پنل مدیریت
              </Link>
              <span>/</span>
              <span className="font-bold text-navy dark:text-white">تالار گفت‌وگوی پرسنل</span>
            </div>
          </div>

          {/* User Status / Guard */}
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              {user?.name || 'کادر مدیریت'}
            </span>
          </div>
        </div>

        {/* Lounge Overview Banner */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-black text-navy dark:text-white">
                    اتاق گفت‌وگوی اختصاصی کادر اداری و علمی
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    فضای ارتباط درون‌سازمانی، هماهنگی برگزاری کارگاه‌ها، پیوست فایل تا سقف ۵۰ مگابایت و بازخورد سریع
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Policies Info */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-slate-600 dark:text-slate-300">
                <HardDrive className="h-3.5 w-3.5 text-primary" />
                <span>حداکثر حجم پیوست: ۵۰ مگابایت</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                <span>پاکسازی تاریخچه توسط مدیر کل</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-slate-600 dark:text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>دسترسی ویژه پرسنل</span>
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Chat Container */}
        <div className="rounded-3xl border border-slate-200 bg-white p-2 sm:p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <AdminChatWidget />
        </div>
      </div>
    </div>
  )
}
