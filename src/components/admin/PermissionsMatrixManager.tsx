import { ADMIN_ROLE_PRESETS, ADMIN_SCOPES } from '@/lib/adminPermissions'
import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import { Shield, Check, X, Sparkles, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface RoleInfo {
  role: string
  nameFa: string
  description: string
  rank: number
}

interface PermissionRow {
  scope: string
  description: string
  superadmin: boolean
  admin: boolean
  student: boolean
}

export function PermissionsMatrixManager() {
  const [current,setCurrent]=useState<string[]>([])
  const [roles, setRoles] = useState<RoleInfo[]>([])
  const [matrix, setMatrix] = useState<PermissionRow[]>([])
  const [loading, setLoading] = useState(true)

  const fetchMatrix = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/admin/permissions-matrix')
      if (res.ok) {
        const data = await res.json()
        setRoles(data.roles || []);setCurrent(data.currentPermissions||[])
        setMatrix(data.permissionsMatrix || [])
      }
    } catch {
      // quiet fallback
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMatrix()
  }, [])

  return (
    <div className="space-y-6" dir="rtl">
      <div className="border rounded-xl p-4 space-y-3 text-xs"><p>دسترسی فعال حساب شما</p><div className="flex flex-wrap gap-2">{current.map(s=><span key={s} className="border bg-primary/5 rounded-full px-3 py-1">{ADMIN_SCOPES[s as keyof typeof ADMIN_SCOPES]}</span>)}</div><p className="text-muted-foreground">مدیرکل می‌تواند از بخش «مدیران، کاربران و مسدودی»، دسترسی هر ادمین را جداگانه تغییر دهد. جدول زیر الگوی عمومی نقش‌ها است.</p></div>
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-navy dark:text-white">
                ماتریس دسترسی‌ها و سطوح مجوز پرسنل (RBAC Security Matrix)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تفکیک اختیارات قانونی مدیر کل، مدیر سطح ۱ (ادمین)، مدیران تخصصی و کاربران عادی
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchMatrix}
            className="gap-1.5 text-xs font-bold rounded-xl dark:bg-slate-800 self-start sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تازه‌سازی ماتریس</span>
          </Button>
        </div>
      </div>

      {/* Roles Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-3">
        {roles.map((r) => (
          <div
            key={r.role}
            className={`rounded-2xl border p-4 shadow-xs transition-all ${
              r.role === 'superadmin'
                ? 'border-primary bg-primary/5 dark:bg-primary/10'
                : r.role === 'admin'
                ? 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-900/60 dark:bg-indigo-950/30'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold text-slate-400 uppercase">{r.role}</span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  r.rank === 1
                    ? 'bg-primary text-white'
                    : r.rank === 2
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                رتبه امنیتی: {r.rank}
              </span>
            </div>
            <h3 className="mt-2 text-sm font-extrabold text-navy dark:text-white">{r.nameFa}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-justify">
              {r.description}
            </p>
          </div>
        ))}
      </div>

      {/* Recommended Role Presets */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-navy dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>بسته‌های پیشنهادی نقش ادمین (Role Presets)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              الگوهای آماده مطابق اصل حداقل دسترسی جهت تعریف سریع پرسنل در بخش کاربران
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_ROLE_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2"
            >
              <div className="font-extrabold text-xs text-slate-900 dark:text-white">{preset.label}</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-5">{preset.description}</p>
              <div className="flex flex-wrap gap-1 pt-1">
                {preset.scopes.map((sc) => (
                  <span
                    key={sc}
                    className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary"
                  >
                    {ADMIN_SCOPES[sc]}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Permissions Table (Horizontal overflow with touch handling) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-navy dark:text-white">
            جدول تطبیق عملیات مجاز در سرور
          </span>
          <span className="text-[11px] text-slate-400">
            اعتبارسنجی سمت سرور (Node.js Express Middleware)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-extrabold">حوزه عملیات (Scope)</th>
                <th className="py-3 px-4 font-extrabold">توضیح عملکرد</th>
                <th className="py-3 px-3 text-center font-bold text-primary">مدیر کل</th>
                <th className="py-3 px-3 text-center font-bold text-indigo-600 dark:text-indigo-400">ادمین</th>
                <th className="py-3 px-3 text-center font-bold text-slate-500">دانشجو</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {matrix.map((row, idx) => (
                <tr
                  key={row.scope}
                  className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors ${
                    idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/20 dark:bg-slate-900/40'
                  }`}
                >
                  <td className="py-3 px-4 font-mono font-bold text-navy dark:text-white truncate">
                    {row.scope}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {row.description}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {row.superadmin ? (
                      <Check className="h-4 w-4 text-emerald-500 mx-auto" />
                    ) : (
                      <X className="h-4 w-4 text-slate-300 dark:text-slate-600 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {row.admin ? (
                      <Check className="h-4 w-4 text-emerald-500 mx-auto" />
                    ) : (
                      <X className="h-4 w-4 text-slate-300 dark:text-slate-600 mx-auto" />
                    )}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {row.student ? (
                      <Check className="h-4 w-4 text-emerald-500 mx-auto" />
                    ) : (
                      <X className="h-4 w-4 text-slate-300 dark:text-slate-600 mx-auto" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
