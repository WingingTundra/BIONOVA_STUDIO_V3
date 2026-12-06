import { Eye, EyeOff } from 'lucide-react'
import { useState, type InputHTMLAttributes } from 'react'

export const PASSWORD_REQUIREMENTS =
  'حداقل ۸ کاراکتر، شامل یک حرف بزرگ انگلیسی (A–Z)، یک عدد (0–9) و یک نشانه خاص مانند !@#$%.'

export function PasswordField(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false)
  const { className = '', ...rest } = props

  return (
    <div className="relative">
      <input
        {...rest}
        type={show ? 'text' : 'password'}
        className={`h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 pe-12 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${className}`}
      />
      <button
        type="button"
        aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
        aria-pressed={show}
        onClick={() => setShow((prev) => !prev)}
        className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-slate-50/90 text-slate-600 transition-colors hover:border-primary/40 hover:bg-white hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-primary/50 dark:hover:text-white"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}
