import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  LockKeyhole,
  ArrowRight,
  Clock,
  Copy,
  Check,
  Search,
  RefreshCw,
  AlertCircle,
  CreditCard,
  ShieldCheck,
  BookOpen,
  ShoppingBag,
  Zap,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { normalizeText } from '@/lib/questionBank';
import { describeScope } from '@/lib/collections';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { apiFetch, apiJson } from '@/lib/api';
import {
  DEFAULT_TAX_RATE_PERCENT,
  calculateTaxBreakdown,
  extractOrderTaxBreakdown,
  normalizeTaxRatePercent,
} from '@/lib/tax';

const controlCls =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-colors';

type LifecycleState = 'active' | 'pending' | 'expired' | 'rejected' | 'cancelled';

type Plan = {
  system: string;
  title: string;
  priceToman: number;
  durationDays: number;
  enabled: boolean;
  scope?: any;
  matchingCount?: number;
  description?: string;
};

const LIFECYCLE_META: Record<LifecycleState, { label: string; cls: string }> = {
  active: { label: 'فعال', cls: 'text-emerald-700 dark:text-emerald-400' },
  pending: { label: 'در انتظار تأیید مالی', cls: 'text-amber-700 dark:text-amber-400' },
  expired: { label: 'منقضی‌شده (قابل تمدید)', cls: 'text-slate-600 dark:text-slate-400' },
  rejected: { label: 'نیازمند اصلاح / رد شده', cls: 'text-rose-700 dark:text-rose-400' },
  cancelled: { label: 'لغو شده', cls: 'text-slate-500 dark:text-slate-400' },
};

function deriveOrderLifecycle(order: any): LifecycleState {
  if (order?.lifecycleState && LIFECYCLE_META[order.lifecycleState as LifecycleState]) {
    return order.lifecycleState as LifecycleState;
  }
  if (order?.status === 'لغو شده') return 'cancelled';
  if (order?.status === 'نیازمند اصلاح یا رد شده') return 'rejected';
  if (['تأیید و پرداخت شد', 'تکمیل شده'].includes(order?.status)) {
    const exp = Date.parse(order?.subscriptionExpiresAt || '');
    return Number.isFinite(exp) && exp <= Date.now() ? 'expired' : 'active';
  }
  return 'pending';
}

export default function QuestionSubscriptions() {
  const checkoutRef = useRef<HTMLElement>(null);
  const { user } = useAuth();
  const { addItem, hasItem } = useCart();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<{
    plans: Plan[];
    access: { staff: boolean; systems: string[]; expires: Record<string, string> };
    orders: any[];
  } | null>(null);
  const [bank, setBank] = useState<any>(null);
  const [gatewayEnabled, setGatewayEnabled] = useState(false);
  const [taxRatePercent, setTaxRatePercent] = useState<number>(DEFAULT_TAX_RATE_PERCENT);
  const [payingOnline, setPayingOnline] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const [tracking, setTracking] = useState('');
  const [payer, setPayer] = useState('');
  const [cardEnd, setCardEnd] = useState('');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; percent: number } | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [receiptImageUrl, setReceiptImageUrl] = useState('');
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [success, setSuccess] = useState('');
  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedSheba, setCopiedSheba] = useState(false);

  useEffect(() => {
    if (user?.name && !payer) setPayer(user.name);
  }, [user?.name]);

  useEffect(() => {
    let live = true;
    setError('');
    Promise.all([
      apiJson('/api/question-subscriptions'),
      apiJson('/api/company/bank-details'),
      apiJson('/api/payments/gateway/status').catch(() => null),
      apiJson('/api/tax/settings').catch(() => null),
    ])
      .then(([d, b, gw, taxRes]) => {
        if (live) {
          setData(d);
          setBank(b);
          setGatewayEnabled(Boolean(gw?.enabled));
          if (taxRes) {
            setTaxRatePercent(normalizeTaxRatePercent(taxRes.ratePercent, DEFAULT_TAX_RATE_PERCENT));
          }
        }
      })
      .catch((e) => {
        if (live) setError(e.message || 'خطا در دریافت لیست اشتراک‌ها');
      });
    return () => {
      live = false;
    };
  }, [user?.id, revision]);

  const selected = data?.plans.find((p) => p.system === params.get('system'));
  const pending = data?.orders.find(
    (o) =>
      o.subscriptionSystem === selected?.system &&
      ['در انتظار تأیید رسید', 'در حال بررسی'].includes(o.status)
  );
  const active =
    selected &&
    data?.orders.some(
      (o) =>
        o.subscriptionSystem === selected.system &&
        ['تأیید و پرداخت شد', 'تکمیل شده'].includes(o.status) &&
        Date.parse(o.subscriptionExpiresAt) > Date.now() &&
        JSON.stringify(o.subscriptionScope || { system: o.subscriptionSystem }) ===
          JSON.stringify(selected.scope || { system: selected.system })
    );

  const baseAfterDiscountToman = selected
    ? Math.max(
        0,
        selected.priceToman -
          (appliedDiscount ? Math.round((selected.priceToman * appliedDiscount.percent) / 100) : 0)
      )
    : 0;
  const selectedTax = calculateTaxBreakdown(baseAfterDiscountToman, taxRatePercent);
  const finalToman = selectedTax.finalTotalToman;

  const handleApplyPromo = async () => {
    if (!selected) return;
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) {
      toast.error('کد تخفیف را وارد کنید.');
      return;
    }
    setPromoBusy(true);
    try {
      const res = await apiJson('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, amount: selected.priceToman * 10 }),
      });
      setAppliedDiscount({ code: res.code || code, percent: Number(res.percent || 0) });
      toast.success(`کد تخفیف ${Number(res.percent || 0).toLocaleString('fa-IR')}٪ اعمال شد.`);
    } catch (e: any) {
      setAppliedDiscount(null);
      toast.error(e?.message || 'کد تخفیف معتبر نیست.');
    } finally {
      setPromoBusy(false);
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('فقط تصویر فیش واریز مجاز است.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم تصویر نباید بیشتر از ۱۰ مگابایت باشد.');
      return;
    }
    setReceiptUploading(true);
    try {
      const blob: Blob = await new Promise((resolve) => {
        const img = new Image();
        const objUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          const scale = Math.min(1, 1280 / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(file);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((b) => resolve(b || file), 'image/jpeg', 0.82);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          resolve(file);
        };
        img.src = objUrl;
      });
      const res = await apiFetch('/api/user/uploads/file?name=receipt.jpg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: blob,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) throw new Error(data?.error || 'بارگذاری تصویر ناموفق بود.');
      setReceiptImageUrl(data.url);
      toast.success('تصویر رسید با موفقیت بارگذاری شد.');
    } catch (err: any) {
      toast.error(err?.message || 'خطا در بارگذاری تصویر رسید.');
    } finally {
      setReceiptUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (receiptUploading) {
      toast.info('تصویر فیش هنوز در حال بارگذاری است.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = await apiJson('/api/question-subscriptions/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: selected.system,
          trackingCode: tracking,
          payerName: payer,
          payerCardEnd: cardEnd,
          discountCode: appliedDiscount?.code || undefined,
          receiptImageUrl: receiptImageUrl || undefined,
          amountToman: finalToman,
          amount: finalToman * 10,
        }),
      });
      setSuccess(r.message);
      setTracking('');
      setCardEnd('');
      setReceiptImageUrl('');
      setPromoCodeInput('');
      setAppliedDiscount(null);
      setRevision((v) => v + 1);
      toast.success(r.message);
    } catch (e: any) {
      setError(e.message || 'ثبت رسید ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddToCart = (plan: Plan) => {
    addItem({
      kind: 'question_subscription',
      id: plan.system,
      title: plan.title,
      subtitle: `${plan.durationDays} روز اعتبار بانک سؤال`,
      priceToman: plan.priceToman,
    });
    toast.success(`«${plan.title}» به سبد خرید اضافه شد.`);
  };

  const handleInstantGateway = async () => {
    if (!selected) return;
    setPayingOnline(true);
    setError('');
    try {
      const res = await apiJson('/api/payments/gateway/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ kind: 'question_subscription', id: selected.system }],
          discountCode: appliedDiscount?.code || undefined,
          payerName: payer || user?.name,
        }),
      });
      if (res.settledImmediately) {
        toast.success('اشتراک با موفقیت فعال شد.');
        setRevision((v) => v + 1);
        return;
      }
      if (res.paymentUrl) {
        if (String(res.paymentUrl).startsWith('/')) {
          navigate(res.paymentUrl);
        } else {
          window.location.assign(res.paymentUrl);
        }
      }
    } catch (e: any) {
      toast.error(e.message || 'اتصال به درگاه پرداخت ناموفق بود.');
    } finally {
      setPayingOnline(false);
    }
  };

  const copyCardNumber = async () => {
    const raw = String(bank?.cardNumber || '').replace(/\s+/g, '');
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedCard(true);
      toast.success('شماره کارت کپی شد.');
      setTimeout(() => setCopiedCard(false), 2000);
    } catch {
      toast.error('امکان کپی خودکار وجود ندارد.');
    }
  };

  const copyShebaNumber = async () => {
    const raw = String(bank?.sheba || bank?.iban || '').replace(/\s+/g, '');
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedSheba(true);
      toast.success('شماره شبا کپی شد.');
      setTimeout(() => setCopiedSheba(false), 2000);
    } catch {
      toast.error('امکان کپی خودکار وجود ندارد.');
    }
  };

  const visiblePlans = (data?.plans || [])
    .filter(
      (p) =>
        (kind === 'all' || p.scope?.[kind]) &&
        normalizeText(p.title + ' ' + describeScope(p.scope).join(' ')).includes(normalizeText(search))
    )
    .sort((a, b) => Number(b.system.startsWith('plan-')) - Number(a.system.startsWith('plan-')));

  const formattedCard = String(bank?.cardNumber || '')
    .replace(/\D/g, '')
    .replace(/(\d{4})(?=\d)/g, '$1 ');

  const shebaValue = String(bank?.sheba || bank?.iban || '').trim();

  const ready = /^[0-9۰-۹]{16}$/.test(String(bank?.cardNumber || '').replace(/[^0-9۰-۹]/g, ''));

  const getPlanStatusForUser = (plan: Plan) => {
    if (!data) return null;
    if (data.access.staff) return { kind: 'staff' as const, label: 'دسترسی مدیریتی' };
    if (data.access.systems.includes(plan.system)) {
      return {
        kind: 'active' as const,
        label: data.access.expires[plan.system]
          ? `فعال تا ${new Date(data.access.expires[plan.system]).toLocaleDateString('fa-IR')}`
          : 'اشتراک فعال',
      };
    }
    const planOrders = data.orders.filter((o) => o.subscriptionSystem === plan.system);
    if (planOrders.some((o) => deriveOrderLifecycle(o) === 'pending')) {
      return { kind: 'pending' as const, label: 'در انتظار تأیید مالی' };
    }
    if (planOrders.some((o) => deriveOrderLifecycle(o) === 'expired')) {
      return { kind: 'expired' as const, label: 'منقضی‌شده · آماده تمدید' };
    }
    return null;
  };

  return (
    <div dir="rtl" className="container-x py-10 space-y-8">
      <div className="space-y-4">
        <Link
          className="inline-flex items-center gap-2 text-primary text-sm font-semibold hover:underline"
          to="/departments"
        >
          <ArrowRight className="w-4 h-4" />
          بازگشت به دپارتمان‌ها
        </Link>

        <header className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-primary text-xs font-extrabold tracking-wide">عضویت در بانک سؤال بایونوا</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              اشتراک مجموعه‌ها و بسته‌های سؤال
            </h1>
            <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
              مجموعهٔ آزمون، سال، سرفصل یا تگ موردنیازتان را انتخاب کنید. هر اشتراک دقیقاً محدودهٔ تعریف‌شده را برای مدت
              اعتبار مشخص باز می‌کند و تمدیدها به انتهای اعتبار فعلی افزوده می‌شوند.
            </p>
          </div>
          <Link
            to="/departments/questions?view=demo"
            className="inline-flex items-center justify-center gap-2 shrink-0 rounded-xl border border-primary/30 bg-primary/8 text-primary hover:bg-primary/15 px-4 py-2.5 text-xs font-bold transition-colors"
          >
            <BookOpen size={15} />
            مشاهده تا ۱۰ سؤال پیش‌نمایشی رایگان
          </Link>
        </header>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 p-4 text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-bold underline"
            onClick={() => setRevision((v) => v + 1)}
          >
            <RefreshCw size={13} />
            تازه‌سازی
          </button>
        </div>
      )}

      {/* Search & Category filter bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            aria-label="جست‌وجوی مجموعه آموزشی"
            className={`${controlCls} pr-10`}
            placeholder="جست‌وجو بر اساس آزمون، سرفصل، سال (مثلاً ارشد، قلب، ۱۴۰۴)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70 p-1">
          {[
            ['all', 'همه بسته‌ها'],
            ['exam', 'بر اساس آزمون'],
            ['year', 'بر اساس سال'],
            ['system', 'بر اساس سرفصل'],
            ['tag', 'بر اساس تگ'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                kind === id
                  ? 'bg-white dark:bg-slate-800 text-primary shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {data && !visiblePlans.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-600 dark:text-slate-400">
          بسته یا مجموعه‌ای با این جست‌وجو پیدا نشد.
        </div>
      )}

      {!data ? (
        <div role="status" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
          {/* Plans Grid */}
          <div className="grid sm:grid-cols-2 gap-4">
            {visiblePlans.map((p) => {
              const owned = data.access.staff || data.access.systems.includes(p.system);
              const statusBadge = getPlanStatusForUser(p);
              const isSelected = selected?.system === p.system;
              const disabledBuy = !p.enabled || data.access.staff || p.matchingCount === 0;

              return (
                <article
                  key={p.system}
                  className={`rounded-2xl border p-5 bg-white dark:bg-slate-900 flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-extrabold text-sm text-slate-900 dark:text-white leading-6">{p.title}</h2>
                      {owned ? (
                        <CheckCircle2 className="text-emerald-600 dark:text-emerald-400 w-5 h-5 shrink-0" />
                      ) : (
                        <LockKeyhole className="text-slate-400 dark:text-slate-500 w-5 h-5 shrink-0" />
                      )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-6" dir="auto">
                      {describeScope(p.scope || { system: p.system }).join(' · ')}
                    </p>

                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {p.scope?.tag && `تطابق تگ‌ها: ${p.scope.tagMode === 'any' ? 'حداقل یکی' : 'همه'} · `}
                      {(p.matchingCount || 0).toLocaleString('fa-IR')} سؤال منتشرشده
                    </p>

                    {p.description && (
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-6">{p.description}</p>
                    )}
                  </div>

                  <div className="pt-5 mt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="tabular-nums">
                        <strong className="text-xl font-extrabold text-slate-900 dark:text-white">
                          {p.priceToman.toLocaleString('fa-IR')}
                        </strong>
                        <span className="text-xs text-slate-500 dark:text-slate-400 mr-1.5">تومان</span>
                      </p>
                      <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {p.durationDays === 365
                          ? 'یک سال'
                          : `${p.durationDays.toLocaleString('fa-IR')} روز`}
                      </span>
                    </div>

                    {statusBadge && (
                      <p
                        className={`text-xs font-bold ${
                          statusBadge.kind === 'active' || statusBadge.kind === 'staff'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : statusBadge.kind === 'pending'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {statusBadge.label}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      {owned && (
                        <Link
                          to={`/departments/questions?collection=${p.system}`}
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-bold transition-colors"
                        >
                          ورود به سؤال‌ها
                        </Link>
                      )}
                      {!disabledBuy && (
                        <button
                          type="button"
                          onClick={() => handleAddToCart(p)}
                          title="افزودن به سبد خرید"
                          aria-label={`افزودن ${p.title} به سبد خرید`}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
                            hasItem('question_subscription', p.system)
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary'
                          }`}
                        >
                          {hasItem('question_subscription', p.system) ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={disabledBuy}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors mr-auto disabled:opacity-45 ${
                          isSelected
                            ? 'bg-primary text-white'
                            : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-primary hover:text-primary'
                        }`}
                        onClick={() => {
                          setParams({ system: p.system });
                          setSuccess('');
                          setError('');
                          if (window.innerWidth < 1024) {
                            checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }
                        }}
                      >
                        {data.access.staff
                          ? 'دسترسی مدیریتی'
                          : !p.enabled
                            ? 'فروش متوقف'
                            : p.matchingCount === 0
                              ? 'به‌زودی'
                              : owned
                                ? 'تمدید اشتراک'
                                : isSelected
                                  ? 'انتخاب‌شده'
                                  : 'انتخاب و خرید'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Checkout & Order History Sidebar */}
          <aside
            ref={checkoutRef}
            className="order-first lg:order-last scroll-mt-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:sticky lg:top-24 space-y-5 shadow-xs"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold text-primary">ثبت و فعال‌سازی اشتراک</p>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {selected ? selected.title : 'یک مجموعه را انتخاب کنید'}
              </h2>
            </div>

            {!selected ? (
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-7">
                برای مشاهدهٔ جزئیات کارت‌به‌کارت و ثبت رسید، یکی از بسته‌های اشتراک را از فهرست انتخاب کنید.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">مبلغ پایه</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {selectedTax.baseToman.toLocaleString('fa-IR')} تومان
                    </span>
                  </div>
                  {appliedDiscount && (
                    <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      کد تخفیف {appliedDiscount.code} ({appliedDiscount.percent.toLocaleString('fa-IR')}٪) روی قیمت پایه اعمال شد.
                    </p>
                  )}
                  {selectedTax.baseToman > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">
                        مالیات ({selectedTax.taxRatePercent.toLocaleString('fa-IR')}٪)
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        + {selectedTax.taxAmountToman.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-2">
                    <span className="font-bold text-slate-700 dark:text-slate-200">مبلغ نهایی قابل پرداخت</span>
                    <strong className="text-sm font-extrabold text-primary tabular-nums">
                      {finalToman === 0 ? 'رایگان' : `${finalToman.toLocaleString('fa-IR')} تومان`}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">مدت اعتبار</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {selected.durationDays.toLocaleString('fa-IR')} روز
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-6 text-slate-600 dark:text-slate-400">
                  فعال‌سازی پس از تأیید رسید توسط واحد مالی انجام می‌شود. مدت اعتبار از زمان تأیید محاسبه شده و در صورت
                  تمدید به انتهای اعتبار فعلی شما اضافه می‌گردد.
                </p>

                {success && (
                  <p
                    role="status"
                    className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 p-4 text-xs leading-6 font-semibold"
                  >
                    {success}
                  </p>
                )}

                {!user ? (
                  <Link
                    to="/login"
                    state={{ from: `/departments/subscriptions?system=${selected.system}` }}
                    className="block text-center rounded-xl bg-primary text-white py-3 px-4 font-bold text-sm hover:opacity-95 transition-opacity"
                  >
                    ورود به حساب برای خرید اشتراک
                  </Link>
                ) : pending ? (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 p-4 text-xs leading-6 space-y-3">
                    <p className="font-bold">رسید این بسته ثبت شده و در صف بررسی واحد مالی است.</p>
                    <p className="opacity-90">
                      شماره پیگیری ثبت‌شده: <span className="font-mono font-bold">{pending.receipt?.trackingCode}</span>
                    </p>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 font-bold underline"
                      onClick={() => setRevision((v) => v + 1)}
                    >
                      <RefreshCw size={13} />
                      بررسی مجدد وضعیت
                    </button>
                  </div>
                ) : data.access.staff ? (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <ShieldCheck size={16} />
                    حساب شما دسترسی کامل مدیریتی دارد.
                  </div>
                ) : !selected.enabled ? (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    فروش این اشتراک در حال حاضر متوقف است.
                  </p>
                ) : !ready ? (
                  <p className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 p-4 text-xs leading-6">
                    اطلاعات حساب بانکی هنوز توسط مدیریت تنظیم نشده است. لطفاً با پشتیبانی تماس بگیرید.
                  </p>
                ) : (
                  <>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                        <Tag size={13} className="text-primary" />
                        کد تخفیف (اختیاری)
                      </span>
                      <div className="flex gap-2">
                        <input
                          dir="ltr"
                          className={`${controlCls} font-mono py-2 text-left`}
                          placeholder="مثلاً RETENTION15"
                          value={promoCodeInput}
                          onChange={(e) => setPromoCodeInput(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={promoBusy}
                          onClick={() => void handleApplyPromo()}
                          className="shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-bold hover:border-primary hover:text-primary"
                        >
                          {promoBusy ? '...' : 'اعمال'}
                        </button>
                      </div>
                    </div>

                    {gatewayEnabled && finalToman > 0 && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={payingOnline}
                          onClick={() => void handleInstantGateway()}
                          className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-3 px-4 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                        >
                          <Zap className="w-4 h-4" />
                          <span>
                            {payingOnline
                              ? 'در حال انتقال به درگاه...'
                              : `پرداخت آنی آنلاین و فعال‌سازی فوری (${finalToman.toLocaleString('fa-IR')} تومان)`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddToCart(selected)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 px-4 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary flex items-center justify-center gap-1.5"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>افزودن به سبد خرید (همراه با تخفیف گروهی)</span>
                        </button>
                      </div>
                    )}

                    {finalToman > 0 && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            <CreditCard size={14} className="text-primary" />
                            {bank?.bankName || 'یا واریز کارت‌به‌کارت'}
                          </span>
                          <button
                            type="button"
                            onClick={copyCardNumber}
                            className="inline-flex items-center gap-1 text-primary font-bold hover:underline"
                          >
                            {copiedCard ? <Check size={13} /> : <Copy size={13} />}
                            {copiedCard ? 'کپی شد' : 'کپی کارت'}
                          </button>
                        </div>
                        <p
                          dir="ltr"
                          className="font-mono font-extrabold text-base tracking-wider text-slate-900 dark:text-white text-center py-1"
                        >
                          {formattedCard || bank?.cardNumber}
                        </p>
                        {shebaValue && (
                          <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 dark:border-slate-700/70 pt-2 text-[11px]">
                            <span dir="ltr" className="font-mono text-slate-600 dark:text-slate-300 truncate">
                              {shebaValue}
                            </span>
                            <button
                              type="button"
                              onClick={copyShebaNumber}
                              className="inline-flex items-center gap-1 text-primary font-bold hover:underline shrink-0"
                            >
                              {copiedSheba ? <Check size={12} /> : <Copy size={12} />}
                              {copiedSheba ? 'کپی شد' : 'کپی شبا'}
                            </button>
                          </div>
                        )}
                        <p className="text-xs text-slate-700 dark:text-slate-300 text-center">
                          به‌نام: <strong>{bank?.cardHolder || bank?.accountHolder}</strong>
                        </p>
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300 text-center tabular-nums">
                          مبلغ واریز: {finalToman.toLocaleString('fa-IR')} تومان
                        </p>
                      </div>
                    )}

                    <form className="space-y-3" onSubmit={submit}>
                      {finalToman > 0 && (
                        <>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-1.5">
                            <span>شماره پیگیری بانکی (۴ تا ۳۰ رقم)</span>
                            <input
                              className={`${controlCls} font-mono text-left`}
                              dir="ltr"
                              inputMode="numeric"
                              placeholder="مثلاً 1234567890"
                              required
                              value={tracking}
                              onChange={(e) => setTracking(e.target.value)}
                            />
                          </label>

                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-1.5">
                            <span>نام و نام خانوادگی پرداخت‌کننده</span>
                            <input
                              className={controlCls}
                              required
                              value={payer}
                              onChange={(e) => setPayer(e.target.value)}
                            />
                          </label>

                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 space-y-1.5">
                            <span>چهار رقم آخر کارت مبدأ (اختیاری)</span>
                            <input
                              className={`${controlCls} font-mono text-left`}
                              dir="ltr"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="مثلاً 4821"
                              value={cardEnd}
                              onChange={(e) => setCardEnd(e.target.value)}
                            />
                          </label>

                          <div className="space-y-1">
                            {receiptImageUrl ? (
                              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs dark:border-emerald-800 dark:bg-emerald-950/30">
                                <span className="font-bold text-emerald-700 dark:text-emerald-300">تصویر رسید بارگذاری شد</span>
                                <button
                                  type="button"
                                  onClick={() => setReceiptImageUrl('')}
                                  className="text-rose-600"
                                  aria-label="حذف تصویر رسید"
                                >
                                  <X size={15} />
                                </button>
                              </div>
                            ) : (
                              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2.5 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-primary cursor-pointer">
                                <Upload size={14} className="text-primary" />
                                <span>{receiptUploading ? 'در حال بارگذاری تصویر...' : 'پیوست تصویر فیش واریزی (اختیاری)'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={receiptUploading}
                                  onChange={handleReceiptUpload}
                                  className="hidden"
                                />
                              </label>
                            )}
                          </div>
                        </>
                      )}

                      <button
                        type="submit"
                        disabled={busy || receiptUploading}
                        className="rounded-xl bg-primary text-white py-3 px-4 w-full text-sm font-bold hover:opacity-95 disabled:opacity-50 transition-opacity"
                      >
                        {busy
                          ? 'در حال ثبت...'
                          : finalToman === 0
                            ? 'تأیید و فعال‌سازی رایگان اشتراک'
                            : active
                              ? 'ثبت رسید تمدید اشتراک'
                              : 'ثبت رسید و درخواست فعال‌سازی'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}

            {/* User Subscription Order History with FSM Lifecycle State */}
            {!!data.orders.length && (
              <section className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  سوابق و وضعیت اشتراک‌های من
                </h3>
                <div className="space-y-2.5 max-h-80 overflow-y-auto pl-1">
                  {data.orders.map((o) => {
                    const life = deriveOrderLifecycle(o);
                    const meta = LIFECYCLE_META[life];
                    return (
                      <div
                        key={o.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <strong className="text-slate-900 dark:text-white leading-5">{o.serviceTitle}</strong>
                          <span className={`shrink-0 font-bold ${meta.cls}`}>{meta.label}</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400">
                          {describeScope(o.subscriptionScope || { system: o.subscriptionSystem }).join(' · ')}
                        </p>
                        {(() => {
                          const tax = extractOrderTaxBreakdown(o);
                          return (
                            <div className="space-y-0.5 text-slate-700 dark:text-slate-300 tabular-nums">
                              <p>
                                {tax.totalToman.toLocaleString('fa-IR')} تومان
                                {o.receipt?.trackingCode && ` · پیگیری: ${o.receipt.trackingCode}`}
                              </p>
                              {tax.hasStoredTax && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  پایه {tax.baseToman.toLocaleString('fa-IR')} + مالیات{' '}
                                  {tax.taxRatePercent.toLocaleString('fa-IR')}٪ ({tax.taxAmountToman.toLocaleString('fa-IR')} تومان)
                                </p>
                              )}
                            </div>
                          );
                        })()}
                        {o.subscriptionExpiresAt && life !== 'cancelled' && life !== 'rejected' && (
                          <p className="text-slate-600 dark:text-slate-400 tabular-nums">
                            {life === 'expired' ? 'پایان اعتبار در ' : 'اعتبار تا '}
                            {new Date(o.subscriptionExpiresAt).toLocaleDateString('fa-IR')}
                          </p>
                        )}
                        {life === 'rejected' && o.rejectionReason && (
                          <p className="text-rose-700 dark:text-rose-400 font-semibold">
                            علت رد: {o.rejectionReason}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
