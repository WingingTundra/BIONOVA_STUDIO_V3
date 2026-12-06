import { Check, Circle, ShieldAlert, ShieldCheck, Shield } from 'lucide-react'

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4
  label: string
  description: string
  isValid: boolean
  checks: {
    length: boolean
    upper: boolean
    digit: boolean
    special: boolean
  }
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    length: password.length >= 8 && password.length <= 128,
    upper: /[A-Z]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[!-/:-@[-`{-~]/.test(password),
  }

  if (!password) {
    return {
      score: 0,
      label: 'قدرت رمز عبور',
      description: 'حداقل ۸ کاراکتر همراه با حرف بزرگ، عدد و یک نشانه خاص وارد کنید.',
      isValid: false,
      checks,
    }
  }

  const metCount = [checks.length, checks.upper, checks.digit, checks.special].filter(Boolean).length

  let score: 1 | 2 | 3 | 4
  if (!checks.length || metCount <= 1) {
    score = 1
  } else if (metCount === 2) {
    score = 2
  } else if (metCount === 3) {
    score = 3
  } else {
    score = 4
  }

  const meta: Record<1 | 2 | 3 | 4, { label: string; description: string }> = {
    1: {
      label: 'رمز ضعیف',
      description: 'این رمز امن نیست؛ حداقل ۸ کاراکتر همراه با عدد و نشانه خاص اضافه کنید.',
    },
    2: {
      label: 'رمز متوسط',
      description: 'قابل قبول است، اما بهتر است سایر موارد امنیتی زیر را هم رعایت کنید.',
    },
    3: {
      label: 'رمز خوب',
      description: 'رمز خوبی انتخاب کرده‌اید؛ فقط یک مورد دیگر تا امنیت کامل باقی مانده است.',
    },
    4: {
      label: 'رمز عالی و بسیار امن',
      description: 'عالی! رمز عبور انتخابی شما بسیار ایمن و استاندارد است.',
    },
  }

  return {
    score,
    label: meta[score].label,
    description: meta[score].description,
    isValid: checks.length && checks.upper && checks.digit && checks.special,
    checks,
  }
}

const BAR_COLORS: Record<1 | 2 | 3 | 4, string> = {
  1: 'bg-rose-500 dark:bg-rose-500',
  2: 'bg-amber-500 dark:bg-amber-400',
  3: 'bg-sky-500 dark:bg-sky-400',
  4: 'bg-emerald-500 dark:bg-emerald-400',
}

const TEXT_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'text-slate-500 dark:text-slate-400',
  1: 'text-rose-600 dark:text-rose-400',
  2: 'text-amber-600 dark:text-amber-400',
  3: 'text-sky-600 dark:text-sky-400',
  4: 'text-emerald-600 dark:text-emerald-400',
}

export function PasswordStrengthMeter({
  password,
  compact = false,
}: {
  password: string
  compact?: boolean
}) {
  const result = evaluatePasswordStrength(password)

  const rules = [
    { key: 'length', ok: result.checks.length, text: 'حداقل ۸ کاراکتر' },
    { key: 'upper', ok: result.checks.upper, text: 'یک حرف بزرگ انگلیسی (A–Z)' },
    { key: 'digit', ok: result.checks.digit, text: 'یک عدد (0–9)' },
    { key: 'special', ok: result.checks.special, text: 'یک نشانه خاص مانند !@#$%' },
  ]

  return (
    <div
      className={`rounded-xl border border-slate-200/90 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/60 ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
      dir="rtl"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${TEXT_COLORS[result.score]}`}>
          {result.score === 4 ? (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          ) : result.score === 1 ? (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Shield className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{result.label}</span>
        </span>
        {result.score > 0 && (
          <span className="font-mono tabular-nums text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {result.score.toLocaleString('fa-IR')} از ۴
          </span>
        )}
      </div>

      {/* 4-segment visual strength bar */}
      <div className="grid grid-cols-4 gap-1.5" role="meter" aria-valuemin={0} aria-valuemax={4} aria-valuenow={result.score} aria-label={result.label}>
        {[1, 2, 3, 4].map((segment) => {
          const active = result.score >= segment
          const color = result.score > 0 ? BAR_COLORS[result.score as 1 | 2 | 3 | 4] : ''
          return (
            <div
              key={segment}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                active ? color : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          )
        })}
      </div>

      <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-400">
        {result.description}
      </p>

      {/* Friendly non-technical checklist */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={`flex items-center gap-1.5 text-[11px] transition-colors ${
              rule.ok
                ? 'font-bold text-emerald-700 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {rule.ok ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Circle className="h-2.5 w-2.5 shrink-0 text-slate-300 dark:text-slate-600" />
            )}
            <span>{rule.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
