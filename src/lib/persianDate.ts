import * as jalaaliModule from 'jalaali-js'
const jalaali = jalaaliModule

export interface JalaliDate {
  gy: number
  gm: number
  gd: number
  jy: number
  jm: number
  jd: number
}

export const PERSIAN_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند'
] as const

export const PERSIAN_WEEK_DAYS = [
  { short: 'ش', full: 'شنبه' },
  { short: 'ی', full: 'یکشنبه' },
  { short: 'د', full: 'دوشنبه' },
  { short: 'س', full: 'سه‌شنبه' },
  { short: 'چ', full: 'چهارشنبه' },
  { short: 'پ', full: 'پنج‌شنبه' },
  { short: 'ج', full: 'جمعه' }
] as const

/**
 * Converts English digits to Persian digits (۰-۹)
 */
export function toPersianDigits(n: number | string): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  return String(n).replace(/\d/g, (x) => persianDigits[parseInt(x, 10)])
}

/**
 * Converts Persian/Arabic digits to English digits
 */
export function toEnglishDigits(str: string): string {
  const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  const arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']
  let res = str
  for (let i = 0; i < 10; i++) {
    res = res.replace(new RegExp(persian[i], 'g'), String(i))
    res = res.replace(new RegExp(arabic[i], 'g'), String(i))
  }
  return res
}

/**
 * Checks if a given Jalali year is a leap year (کبیسه)
 */
export function isJalaliLeapYear(jy: number): boolean {
  return jalaali.isLeapJalaaliYear(jy)
}

/**
 * Returns the number of days in a given Jalali month (1-indexed: 1 = Farvardin, 12 = Esfand)
 */
export function getDaysInJalaliMonth(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm)
}

/**
 * Convert Gregorian date to Jalali date
 * Uses astronomical / arithmetic Jalaali conversion
 */
export function gregorianToJalali(gy: number, gm: number, gd: number): { jy: number; jm: number; jd: number } {
  const res = jalaali.toJalaali(gy, gm, gd)
  return { jy: res.jy, jm: res.jm, jd: res.jd }
}

/**
 * Convert Jalali date to Gregorian date
 */
export function jalaliToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  const res = jalaali.toGregorian(jy, jm, jd)
  return { gy: res.gy, gm: res.gm, gd: res.gd }
}

/**
 * Gets the current Jalali year, month, and day safely without timezone drift
 */
export function getCurrentJalaliDate(): { jy: number; jm: number; jd: number } {
  const now = new Date()
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

/**
 * Get weekday offset of the first day of a given Jalali month
 * Persian week starts on Saturday (0 = Saturday, 1 = Sunday, ..., 6 = Friday)
 * 
 * Verified: 1 Aban 1405 -> October 23, 2026 (Friday -> offset 6)
 */
export function getFirstDayOfJalaliMonth(jy: number, jm: number): number {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, 1)
  // Use noon to avoid any midnight timezone daylight-saving offset issues
  const d = new Date(gy, gm - 1, gd, 12, 0, 0)
  const jsDay = d.getDay() // 0 = Sunday, 1 = Monday, ..., 5 = Friday, 6 = Saturday
  return (jsDay + 1) % 7 // Convert to: 0 = Saturday, 1 = Sunday, ..., 5 = Thursday, 6 = Friday
}

/**
 * Calculate weekday for any specific Jalali date (0 = Saturday, ..., 6 = Friday)
 */
export function getJalaliWeekday(jy: number, jm: number, jd: number): { index: number; name: string; short: string } {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd)
  const d = new Date(gy, gm - 1, gd, 12, 0, 0)
  const jsDay = d.getDay()
  const offset = (jsDay + 1) % 7
  return {
    index: offset,
    name: PERSIAN_WEEK_DAYS[offset].full,
    short: PERSIAN_WEEK_DAYS[offset].short
  }
}

/**
 * Format a Date or date string to Persian format: e.g. "۱ آبان ۱۴۰۵" or "جمعه، ۱ آبان ۱۴۰۵"
 */
export function formatToPersianDate(
  dateInput: Date | string | number,
  options?: { showDayOfWeek?: boolean; showTime?: boolean; numeric?: boolean }
): string {
  try {
    const d = new Date(dateInput)
    if (isNaN(d.getTime())) return String(dateInput)

    const gy = d.getFullYear()
    const gm = d.getMonth() + 1
    const gd = d.getDate()
    const { jy, jm, jd } = gregorianToJalali(gy, gm, gd)

    if (options?.numeric) {
      const monthStr = jm.toString().padStart(2, '0')
      const dayStr = jd.toString().padStart(2, '0')
      return `${toPersianDigits(jy)}/${toPersianDigits(monthStr)}/${toPersianDigits(dayStr)}`
    }

    const monthName = PERSIAN_MONTH_NAMES[jm - 1]
    let res = `${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`

    if (options?.showDayOfWeek) {
      const jsDay = d.getDay()
      const persianWeekIndex = (jsDay + 1) % 7
      const dayOfWeek = PERSIAN_WEEK_DAYS[persianWeekIndex].full
      res = `${dayOfWeek}، ${res}`
    }

    if (options?.showTime) {
      const hours = d.getHours().toString().padStart(2, '0')
      const mins = d.getMinutes().toString().padStart(2, '0')
      res += ` ساعت ${toPersianDigits(hours)}:${toPersianDigits(mins)}`
    }

    return res
  } catch {
    return String(dateInput)
  }
}

export const formatPersianDate = formatToPersianDate

