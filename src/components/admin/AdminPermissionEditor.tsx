import { useEffect, useState } from 'react'
import { Check, Shield, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { ADMIN_ROLE_PRESETS, ADMIN_SCOPES, adminScopes } from '@/lib/adminPermissions'
import { apiJson } from '@/lib/api'
import { Button } from '@/components/ui/button'

export function AdminPermissionEditor({
  account,
  onSaved,
}: {
  account: any
  onSaved: () => void
}) {
  const [selected, setSelected] = useState<string[]>(adminScopes(account))
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setSelected(adminScopes(account))
  }, [account])

  if (account.role === 'superadmin') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-3 text-xs font-bold text-indigo-800 dark:text-indigo-200">
        <Shield className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
        <span>مدیرکل (Superadmin) · دسترسی کامل و بدون محدودیت به تمام ماژول‌های سیستم</span>
      </div>
    )
  }

  if (account.role !== 'admin') return null

  const savePermissions = async () => {
    setBusy(true)
    try {
      await apiJson(`/api/admin/users/${account.id}/permissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: selected }),
      })
      toast.success('سطوح دسترسی ادمین با موفقیت ذخیره شد.')
      onSaved()
    } catch (e: any) {
      toast.error(e.message || 'خطا در ذخیره دسترسی‌ها')
    } finally {
      setBusy(false)
    }
  }

  return (
    <fieldset
      dir="rtl"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4"
    >
      <legend className="px-2 text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
        <Shield className="h-3.5 w-3.5 text-primary" />
        <span>سطوح دسترسی {account.name}</span>
      </legend>

      {/* Quick 1-click Role Presets */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-amber-500" />
          اعمال سریع الگوی نقش پیشنهادی:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {ADMIN_ROLE_PRESETS.map((preset) => {
            const matches =
              preset.scopes.length === selected.length &&
              preset.scopes.every((s) => selected.includes(s))
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelected([...preset.scopes])}
                title={preset.description}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  matches
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-primary/40'
                }`}
              >
                {matches && <Check className="h-3 w-3" />}
                <span>{preset.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Individual Scope Checkboxes */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {Object.entries(ADMIN_SCOPES).map(([id, label]) => {
          const checked = selected.includes(id)
          return (
            <label
              key={id}
              className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                checked
                  ? 'border-primary/50 bg-primary/5 text-slate-900 dark:text-white font-semibold'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, id]
                      : selected.filter((s) => s !== id)
                  )
                }
                className="h-4 w-4 accent-primary shrink-0"
              />
              <span>{label}</span>
            </label>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {selected.length === 0
            ? 'هیچ حوزه تخصصی انتخاب نشده (فقط پیشخوان و مرکز خدمات)'
            : `${selected.length.toLocaleString('fa-IR')} حوزه دسترسی فعال`}
        </span>
        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={() => void savePermissions()}
          className="h-8 px-4 text-xs font-bold bg-navy dark:bg-primary text-white"
        >
          {busy ? 'در حال ذخیره...' : 'ذخیره دسترسی‌ها'}
        </Button>
      </div>
    </fieldset>
  )
}
