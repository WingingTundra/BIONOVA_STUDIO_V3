import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api';
import { questionOrgans, departmentExams, questionDepartments } from '@/lib/questionBank';
import { describeScope, collectionValues, type CollectionScope } from '@/lib/collections';
import {
  Plus,
  Layers,
  Check,
  Pencil,
  Package,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  PlayCircle,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';

const fieldCls =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-colors';

interface PlanDraft {
  id: string;
  title: string;
  description: string;
  priceToman: number;
  durationDays: number;
  enabled: boolean;
  scope: CollectionScope;
}

const BLANK_PLAN: PlanDraft = {
  id: '',
  title: '',
  description: '',
  priceToman: 100000,
  durationDays: 365,
  enabled: true,
  scope: {},
};

export function ScopedPlans() {
  const [form, setForm] = useState<PlanDraft>(BLANK_PLAN);
  const [plans, setPlans] = useState<any[]>([]);
  const [facets, setFacets] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [year, setYear] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showAllSteps, setShowAllSteps] = useState(false);
  const [inspectPlan, setInspectPlan] = useState<any | null>(null);

  const load = () => apiJson('/api/admin/questions/scoped-plans').then(setPlans);

  useEffect(() => {
    Promise.all([load(), apiJson('/api/questions/facets').then(setFacets)]).catch((e) =>
      setError(e.message || 'خطا در دریافت مجموعه‌ها')
    );
  }, []);

  const scopeKey = JSON.stringify(form.scope);
  useEffect(() => {
    let live = true;
    setCount(null);
    if (!Object.keys(form.scope).length) return;
    const timer = setTimeout(() => {
      apiJson('/api/admin/questions/scoped-plans/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: form.scope }),
      })
        .then((v) => {
          if (live) setCount(v.matchingCount);
        })
        .catch((e) => {
          if (live) setError(e.message || 'خطا در پیش‌نمایش محدوده');
        });
    }, 220);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [scopeKey]);

  const toggle = (key: string, value: string) => {
    const values = collectionValues((form.scope as any)[key]);
    const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
    const scope: any = { ...form.scope };
    if (next.length) {
      scope[key] = next;
    } else {
      delete scope[key];
      if (key === 'tag') delete scope.tagMode;
    }
    setForm({ ...form, scope });
  };

  const groups = [
    {
      key: 'exam',
      label: 'آزمون‌ها',
      hint: 'مثلاً تمام سؤال‌های ارشد پرستاری یا دکتری',
      items: departmentExams.map((i) => ({ value: i.id, label: i.title })),
    },
    {
      key: 'year',
      label: 'سال برگزاری',
      hint: 'یک سال یا چند سال مشخص (مثلاً ۱۴۰۴)',
      items: [...new Set([...Object.keys(facets?.years || {}), ...collectionValues(form.scope.year)])]
        .sort()
        .reverse()
        .map((y) => ({ value: y, label: y })),
    },
    {
      key: 'system',
      label: 'سرفصل / ارگان',
      hint: 'مثلاً قلب و عروق، مغز و اعصاب',
      items: questionOrgans.map((i) => ({ value: i.id, label: i.label })),
    },
    {
      key: 'tag',
      label: 'برچسب‌های ثبت‌شده',
      hint: 'فروش بر اساس تگ‌های واقعی ثبت‌شده روی سؤالات',
      items: Object.entries(facets?.tags || {}).map(([tag, n]) => ({ value: tag, label: `${tag} (${n})` })),
    },
    {
      key: 'department',
      label: 'رشته‌ها',
      hint: 'محدود کردن بسته به رشتهٔ موردنظر',
      items: questionDepartments.map((i) => ({ value: i.id, label: i.label })),
    },
  ];

  const step1Done =
    form.title.trim().length > 0 &&
    Number.isInteger(form.priceToman) &&
    form.priceToman >= 1000 &&
    Number.isInteger(form.durationDays) &&
    form.durationDays >= 1;
  const step2Done = Object.keys(form.scope).length > 0;
  const step3Ready = step1Done && step2Done && count !== null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!step1Done) {
      setStep(1);
      setError('ابتدا عنوان، مبلغ معتبر و مدت اعتبار بسته را کامل کنید.');
      return;
    }
    if (!step2Done) {
      setStep(2);
      setError('حداقل یک محدوده (آزمون، سال، سرفصل، تگ یا رشته) انتخاب کنید.');
      return;
    }
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await apiJson('/api/admin/questions/scoped-plans' + (form.id ? '/' + form.id : ''), {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      await load();
      const okMsg = form.id
        ? 'بسته اشتراک به‌روزرسانی شد. خریدهای قبلی کاربران محدودهٔ زمان خرید خود را حفظ می‌کنند.'
        : 'بسته اشتراک جدید ساخته شد و آمادهٔ فروش است.';
      setMessage(okMsg);
      toast.success(okMsg);
      setForm(BLANK_PLAN);
      setStep(1);
    } catch (err: any) {
      setError(err.message || 'ذخیره مجموعه ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (plan: any) => {
    try {
      await apiJson('/api/admin/questions/scoped-plans/' + plan.system, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...plan, enabled: !plan.enabled }),
      });
      await load();
      toast.success(plan.enabled ? 'فروش این بسته متوقف شد.' : 'فروش این بسته فعال شد.');
    } catch (err: any) {
      toast.error(err.message || 'تغییر وضعیت ناموفق بود.');
    }
  };

  const startEdit = (plan: any) => {
    setForm({
      ...BLANK_PLAN,
      ...plan,
      id: plan.system,
      scope: plan.scope || {},
    });
    setStep(1);
    setMessage('');
    setError('');
    setInspectPlan(null);
  };

  const stepsMeta: Array<{ id: 1 | 2 | 3; label: string; done: boolean }> = [
    { id: 1, label: 'گام ۱: عنوان، قیمت و اعتبار', done: step1Done },
    { id: 2, label: 'گام ۲: انتخاب محدوده سؤالات', done: step2Done },
    { id: 3, label: 'گام ۳: پیش‌نمایش و انتشار', done: step3Ready },
  ];

  return (
    <section className="space-y-6" id="collection-settings" dir="rtl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <Layers size={21} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              سازندهٔ بسته‌های اشتراک و مجموعه‌های اختصاصی
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              ترکیب آزمون، سال، سرفصل، تگ و رشته با قیمت و مدت اعتبار مستقل · بدون اثر روی خریدهای قبلی کاربران
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllSteps((v) => !v)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary transition-colors"
          >
            {showAllSteps ? 'نمایش گام‌به‌گام' : 'نمایش همه گام‌ها یکجا'}
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(BLANK_PLAN);
              setStep(1);
              setMessage('');
              setError('');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary/10 text-primary hover:bg-primary/15 px-3 py-2 text-xs font-bold transition-colors"
          >
            <Plus size={15} />
            بستهٔ جدید
          </button>
        </div>
      </header>

      <div className="grid xl:grid-cols-[1fr_360px] gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white">
                {form.id ? `در حال ویرایش: ${form.title || 'بسته اشتراک'}` : 'تعریف بستهٔ اشتراک جدید'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                مراحل زیر را به ترتیب تکمیل کنید و سپس بسته را منتشر نمایید.
              </p>
            </div>
            {form.id && (
              <button
                type="button"
                onClick={() => {
                  setForm(BLANK_PLAN);
                  setStep(1);
                }}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 transition-colors"
              >
                انصراف از ویرایش
              </button>
            )}
          </div>

          {!showAllSteps && (
            <nav aria-label="مراحل ساخت بسته" className="grid sm:grid-cols-3 gap-2.5">
              {stepsMeta.map((s) => {
                const active = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-right text-xs font-bold transition-colors ${
                      active
                        ? 'border-primary bg-primary/8 text-primary dark:bg-primary/15'
                        : s.done
                          ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        active
                          ? 'bg-primary text-white'
                          : s.done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {s.done && !active ? <Check size={13} /> : s.id}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* STEP 1 */}
          {(showAllSteps || step === 1) && (
            <div className="space-y-4">
              {showAllSteps && (
                <h4 className="text-xs font-extrabold text-primary">گام ۱ — عنوان، توضیحات و قیمت‌گذاری</h4>
              )}
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-2">
                <span>عنوان بسته اشتراک</span>
                <input
                  required
                  maxLength={150}
                  className={fieldCls}
                  placeholder="مثلاً ارشد پرستاری ۱۴۰۴ — سرفصل قلب و عروق"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-2">
                <span>توضیح کوتاه برای خریدار (اختیاری)</span>
                <textarea
                  rows={2}
                  className={fieldCls}
                  placeholder="مزایا یا توضیح محتوای این بسته برای نمایش در صفحه خرید اشتراک..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-2">
                  <span>قیمت اشتراک (تومان)</span>
                  <input
                    required
                    type="number"
                    min={1000}
                    max={1e8}
                    step={1000}
                    dir="ltr"
                    className={`${fieldCls} tabular-nums text-left`}
                    value={form.priceToman}
                    onChange={(e) => setForm({ ...form, priceToman: Number(e.target.value) })}
                  />
                </label>

                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-2">
                  <span>مدت اعتبار (روز)</span>
                  <input
                    required
                    type="number"
                    min={1}
                    max={3660}
                    dir="ltr"
                    className={`${fieldCls} tabular-nums text-left`}
                    value={form.durationDays}
                    onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })}
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {[
                      { d: 30, l: '۱ ماه' },
                      { d: 90, l: '۳ ماه' },
                      { d: 180, l: '۶ ماه' },
                      { d: 365, l: '۱ سال' },
                    ].map((preset) => (
                      <button
                        key={preset.d}
                        type="button"
                        onClick={() => setForm({ ...form, durationDays: preset.d })}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          form.durationDays === preset.d
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                        }`}
                      >
                        {preset.l}
                      </button>
                    ))}
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {(showAllSteps || step === 2) && (
            <div className="space-y-4">
              {showAllSteps && (
                <h4 className="text-xs font-extrabold text-primary pt-2 border-t border-slate-200 dark:border-slate-800">
                  گام ۲ — انتخاب محدوده سؤالات بسته
                </h4>
              )}
              <p className="text-xs leading-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-slate-700 dark:text-slate-300">
                گزینه‌های داخل هر گروه با «یا» ترکیب می‌شوند و بین گروه‌ها «و» اعمال می‌شود. برای مثال، انتخاب فقط «ارشد»
                همهٔ سال‌ها و مباحث آن آزمون را باز می‌کند و انتخاب «ارشد + ۱۴۰۴ + قلب» فقط همان برش مشخص را شامل می‌شود.
              </p>

              <div className="space-y-3">
                {groups.map((g) => {
                  const selectedCount = collectionValues((form.scope as any)[g.key]).length;
                  return (
                    <details
                      key={g.key}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-4"
                      open={g.key === 'exam' || g.key === 'system' || selectedCount > 0}
                    >
                      <summary className="cursor-pointer flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white select-none">
                        <span>{g.label}</span>
                        <span className="text-xs font-semibold text-primary tabular-nums">
                          {selectedCount ? `${selectedCount.toLocaleString('fa-IR')} مورد انتخاب‌شده` : 'همه موارد'}
                        </span>
                      </summary>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{g.hint}</p>
                      <div className="grid sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto mt-3 pr-0.5">
                        {g.items.map((item) => {
                          const checked = collectionValues((form.scope as any)[g.key]).includes(item.value);
                          return (
                            <label
                              key={item.value}
                              className={`flex gap-2.5 items-center rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'border-primary bg-primary/8 text-slate-900 dark:text-white font-semibold'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="accent-primary"
                                checked={checked}
                                onChange={() => toggle(g.key, item.value)}
                              />
                              <span className="truncate">{item.label}</span>
                            </label>
                          );
                        })}
                        {!g.items.length && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 col-span-2 py-2">
                            هنوز موردی در بانک سؤال ثبت نشده است.
                          </p>
                        )}
                      </div>

                      {g.key === 'year' && (
                        <div className="flex gap-2 mt-3">
                          <input
                            className={fieldCls}
                            aria-label="افزودن سال"
                            placeholder="افزودن سال جدید (مثلاً ۱۴۰۴)"
                            value={year}
                            onChange={(e) => setYear(e.target.value)}
                          />
                          <button
                            type="button"
                            className="shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-primary transition-colors"
                            onClick={() => {
                              const y = year.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
                              if (/^1[345]\d{2}$/.test(y)) {
                                if (!collectionValues(form.scope.year).includes(y)) toggle('year', y);
                                setYear('');
                              } else {
                                toast.error('سال شمسی ۴ رقمی معتبر وارد کنید (مثلاً ۱۴۰۴).');
                              }
                            }}
                          >
                            افزودن سال
                          </button>
                        </div>
                      )}

                      {g.key === 'tag' && form.scope.tag && (
                        <label className="block mt-3 text-xs font-bold text-slate-700 dark:text-slate-200 space-y-1.5">
                          <span>منطق تطابق برچسب‌ها</span>
                          <select
                            className={fieldCls}
                            value={form.scope.tagMode || 'all'}
                            onChange={(e) =>
                              setForm({ ...form, scope: { ...form.scope, tagMode: e.target.value as any } })
                            }
                          >
                            <option value="all">سؤال باید همهٔ تگ‌های انتخاب‌شده را داشته باشد (دقیق‌تر)</option>
                            <option value="any">داشتن حداقل یکی از تگ‌های انتخاب‌شده کافی است (گسترده‌تر)</option>
                          </select>
                        </label>
                      )}
                    </details>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {(showAllSteps || step === 3) && (
            <div className="space-y-4">
              {showAllSteps && (
                <h4 className="text-xs font-extrabold text-primary pt-2 border-t border-slate-200 dark:border-slate-800">
                  گام ۳ — پیش‌نمایش نهایی و انتشار
                </h4>
              )}
              <div className="rounded-xl border border-primary/25 bg-primary/5 dark:bg-primary/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                    <Sparkles size={16} className="text-primary" />
                    <span className="tabular-nums">
                      {count === null
                        ? 'ابتدا محدوده را در گام ۲ انتخاب کنید'
                        : `${count.toLocaleString('fa-IR')} سؤال منتشرشده در این بسته قرار می‌گیرد`}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-primary tabular-nums">
                    {Number(form.priceToman || 0).toLocaleString('fa-IR')} تومان ·{' '}
                    {Number(form.durationDays || 0).toLocaleString('fa-IR')} روز
                  </span>
                </div>

                {form.title && (
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    عنوان: <strong className="text-slate-900 dark:text-white">{form.title}</strong>
                  </p>
                )}

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-6">
                  {describeScope(form.scope).length
                    ? describeScope(form.scope).join(' · ')
                    : 'هنوز هیچ شرطی برای محدوده انتخاب نشده است.'}
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-primary h-4 w-4"
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                />
                <span>فروش این بسته بلافاصله در فروشگاه اشتراک فعال باشد</span>
              </label>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
            >
              {message}
            </p>
          )}

          {/* Footer navigation & save */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            {!showAllSteps ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:border-primary transition-colors"
                >
                  <ChevronRight size={15} />
                  گام قبلی
                </button>
                {step < 3 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    گام بعدی
                    <ChevronLeft size={15} />
                  </button>
                )}
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {count !== null ? `${count.toLocaleString('fa-IR')} سؤال منطبق` : 'در انتظار انتخاب محدوده'}
              </span>
            )}

            {(showAllSteps || step === 3) && (
              <button
                type="submit"
                disabled={busy || !step3Ready}
                className="rounded-xl bg-primary text-white px-6 py-2.5 text-sm font-bold hover:opacity-95 disabled:opacity-45 transition-opacity"
              >
                {busy ? 'در حال ذخیره…' : form.id ? 'ذخیره تغییرات بسته' : 'انتشار بسته اشتراک'}
              </button>
            )}
          </div>
        </form>

        {/* Saved plans sidebar */}
        <aside className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Package size={17} className="text-primary" />
              بسته‌های تعریف‌شده ({plans.length.toLocaleString('fa-IR')})
            </h3>
          </div>

          {!plans.length && (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-6 text-center text-xs leading-6 text-slate-600 dark:text-slate-400">
              اولین بستهٔ اختصاصی را از فرم سمت راست بسازید. پلن‌های پیش‌فرض هر ارگان در بخش پایین قابل تنظیم هستند.
            </div>
          )}

          {plans.map((p) => (
            <article
              key={p.system}
              className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 space-y-3 transition-colors ${
                form.id === p.system
                  ? 'border-primary ring-1 ring-primary/30'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">{p.title}</h4>
                <span
                  className={`shrink-0 text-[11px] font-bold ${
                    p.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {p.enabled ? 'فعال' : 'متوقف'}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-6">
                {describeScope(p.scope).join(' · ') || 'بدون شرط محدوده'}
              </p>

              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                {Number(p.matchingCount || 0).toLocaleString('fa-IR')} سؤال ·{' '}
                {Number(p.priceToman || 0).toLocaleString('fa-IR')} تومان ·{' '}
                {Number(p.durationDays || 0).toLocaleString('fa-IR')} روز
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setInspectPlan(p)}
                  className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-primary transition-colors"
                >
                  <Eye size={13} />
                  مشاهده
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <Pencil size={13} />
                  ویرایش
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleEnabled(p)}
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mr-auto transition-colors"
                >
                  {p.enabled ? <PauseCircle size={13} /> : <PlayCircle size={13} />}
                  {p.enabled ? 'توقف فروش' : 'فعال‌سازی'}
                </button>
              </div>
            </article>
          ))}
        </aside>
      </div>

      {/* Plan Inspector Modal */}
      {inspectPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setInspectPlan(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-primary">جزئیات بسته اشتراک</p>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">{inspectPlan.title}</h3>
              </div>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setInspectPlan(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            {inspectPlan.description && (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-7">{inspectPlan.description}</p>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-4">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">قیمت</dt>
                <dd className="font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {Number(inspectPlan.priceToman || 0).toLocaleString('fa-IR')} تومان
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">مدت اعتبار</dt>
                <dd className="font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {Number(inspectPlan.durationDays || 0).toLocaleString('fa-IR')} روز
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">تعداد سؤالات منطبق</dt>
                <dd className="font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {Number(inspectPlan.matchingCount || 0).toLocaleString('fa-IR')} سؤال
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">وضعیت فروش</dt>
                <dd
                  className={`font-extrabold mt-1 ${
                    inspectPlan.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {inspectPlan.enabled ? 'فعال در فروشگاه' : 'متوقف‌شده'}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">محدودهٔ دسترسی این بسته</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-6 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                {describeScope(inspectPlan.scope).join(' · ') || '—'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setInspectPlan(null)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                بستن
              </button>
              <button
                type="button"
                onClick={() => startEdit(inspectPlan)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-white px-4 py-2 text-xs font-bold"
              >
                <Pencil size={13} />
                ویرایش این بسته
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
