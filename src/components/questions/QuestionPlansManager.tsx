import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api';
import { toast } from 'sonner';
import { SlidersHorizontal, Save, ChevronDown } from 'lucide-react';

export function QuestionPlansManager() {
  const [plans, setPlans] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiJson('/api/admin/questions/subscription-plans')
      .then((v) => setPlans(v.filter((p: any) => !p.system.startsWith('plan-'))))
      .catch((e) => setError(e.message || 'خطا در دریافت پلن‌ها'));
  }, []);

  const activeCount = plans.filter((p) => p.enabled).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const updated = await apiJson('/api/admin/questions/subscription-plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plans }),
      });
      setPlans(updated.filter((p: any) => !p.system.startsWith('plan-')));
      toast.success('پلن‌های اشتراک سرفصل‌ها ذخیره شد.');
    } catch (err: any) {
      setError(err.message || 'ذخیره تنظیمات اشتراک ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <details
      dir="rtl"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-3 list-none select-none">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
            <SlidersHorizontal size={17} />
          </span>
          <div>
            <p className="font-extrabold text-sm text-slate-900 dark:text-white">
              تنظیم پلن‌های پیش‌فرض هر سرفصل (ارگان)
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {plans.length
                ? `${activeCount.toLocaleString('fa-IR')} از ${plans.length.toLocaleString('fa-IR')} سرفصل فعال · پیش‌فرض ۱۰۰,۰۰۰ تومان / ۳۶۵ روز`
                : 'در حال بارگذاری پلن‌های سرفصل‌ها…'}
            </p>
          </div>
        </div>
        <ChevronDown
          size={18}
          className={`text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </summary>

      {open && (
        <form className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-5" onSubmit={handleSubmit}>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-6">
            تغییر مبلغ و مدت اعتبار فقط برای خریدهای جدید اعمال می‌شود و اشتراک‌های فعال قبلی کاربران دست‌نخورده باقی
            می‌مانند. تأیید فیش‌های واریزی از بخش مالی پنل انجام می‌شود.
          </p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {plans.map((p, i) => (
              <div
                key={p.system}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  p.enabled
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
                    : 'border-slate-200/70 dark:border-slate-800/70 bg-slate-100/50 dark:bg-slate-950/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{p.title}</h3>
                  <span
                    className={`text-[11px] font-bold ${
                      p.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {p.enabled ? 'فعال' : 'غیرفعال'}
                  </span>
                </div>

                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1.5">
                  <span>مبلغ (تومان)</span>
                  <input
                    aria-label={`قیمت ${p.title}`}
                    dir="ltr"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-left tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    type="number"
                    min="1000"
                    max="100000000"
                    step="1000"
                    value={p.priceToman}
                    onChange={(e) =>
                      setPlans(plans.map((x, n) => (n === i ? { ...x, priceToman: Number(e.target.value) } : x)))
                    }
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1.5">
                  <span>مدت اعتبار (روز)</span>
                  <input
                    aria-label={`مدت ${p.title}`}
                    dir="ltr"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-left tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    type="number"
                    min="1"
                    max="3660"
                    value={p.durationDays}
                    onChange={(e) =>
                      setPlans(plans.map((x, n) => (n === i ? { ...x, durationDays: Number(e.target.value) } : x)))
                    }
                  />
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    className="accent-primary h-4 w-4"
                    checked={p.enabled}
                    onChange={(e) =>
                      setPlans(plans.map((x, n) => (n === i ? { ...x, enabled: e.target.checked } : x)))
                    }
                  />
                  <span>امکان خرید فعال باشد</span>
                </label>
              </div>
            ))}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || !plans.length}
              className="inline-flex items-center gap-2 rounded-xl bg-primary text-white px-5 py-2.5 font-bold text-xs hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              <Save size={15} />
              {busy ? 'در حال ذخیره…' : 'ذخیره تنظیمات سرفصل‌ها'}
            </button>
          </div>
        </form>
      )}
    </details>
  );
}
