/**
 * Persian & International SMS Encoding & Segmentation Calculator
 * Standards: 3GPP TS 23.038 / GSM 03.38 & UCS-2 / UTF-16
 */

export interface SmsAnalysis {
  isUnicode: boolean
  encoding: 'GSM-7' | 'UCS-2'
  charCount: number
  segmentCount: number
  maxCharsPerCurrentSegment: number
  charsLeftInCurrentSegment: number
  maxRecommendedSegments: number
  isOverLimit: boolean
  warning?: string
  costMultiplier: number
}

// GSM 7-bit default alphabet characters
const GSM7_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1bÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
const GSM7_EXTENDED = '|^€{}[]~\\'

export function analyzeSmsMessage(text: string): SmsAnalysis {
  const charCount = text.length

  if (charCount === 0) {
    return {
      isUnicode: false,
      encoding: 'GSM-7',
      charCount: 0,
      segmentCount: 0,
      maxCharsPerCurrentSegment: 160,
      charsLeftInCurrentSegment: 160,
      maxRecommendedSegments: 5,
      isOverLimit: false,
      costMultiplier: 0
    }
  }

  // Detect whether the text contains characters outside GSM-7 (e.g., Persian, Arabic, Emoji)
  let isUnicode = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (!GSM7_BASIC.includes(char) && !GSM7_EXTENDED.includes(char)) {
      isUnicode = true
      break
    }
  }

  if (isUnicode) {
    // UCS-2 / Persian Encoding:
    // Single SMS: 70 chars max
    // Multi-part SMS: 67 chars per segment (due to 6-byte UDH concatenation header)
    const singleLimit = 70
    const multiLimit = 67
    const maxRecommendedSegments = 4 // standard provider warning threshold

    let segmentCount = 1
    let charsLeftInCurrentSegment = 0

    if (charCount <= singleLimit) {
      segmentCount = 1
      charsLeftInCurrentSegment = singleLimit - charCount
    } else {
      segmentCount = Math.ceil(charCount / multiLimit)
      const maxPossible = segmentCount * multiLimit
      charsLeftInCurrentSegment = maxPossible - charCount
    }

    const isOverLimit = segmentCount > maxRecommendedSegments
    let warning: string | undefined

    if (segmentCount > 1) {
      warning = `پیام فارسی چندبخشی (${segmentCount} پیامک محاسبه می‌شود). هزینه به ازای هر بخش مجزا کسر خواهد شد.`
    }
    if (isOverLimit) {
      warning = `هشدار: طول پیامک (${charCount} نویسه) بیش از حد استاندارد ${maxRecommendedSegments} بخش است و ممکن است توسط برخی اپراتورها رد شود.`
    }

    return {
      isUnicode: true,
      encoding: 'UCS-2',
      charCount,
      segmentCount,
      maxCharsPerCurrentSegment: segmentCount === 1 ? singleLimit : multiLimit,
      charsLeftInCurrentSegment,
      maxRecommendedSegments,
      isOverLimit,
      warning,
      costMultiplier: segmentCount
    }
  } else {
    // GSM-7 Encoding:
    // Single SMS: 160 chars
    // Multi-part: 153 chars per segment
    const singleLimit = 160
    const multiLimit = 153
    const maxRecommendedSegments = 5

    let segmentCount = 1
    let charsLeftInCurrentSegment = 0

    if (charCount <= singleLimit) {
      segmentCount = 1
      charsLeftInCurrentSegment = singleLimit - charCount
    } else {
      segmentCount = Math.ceil(charCount / multiLimit)
      const maxPossible = segmentCount * multiLimit
      charsLeftInCurrentSegment = maxPossible - charCount
    }

    const isOverLimit = segmentCount > maxRecommendedSegments

    return {
      isUnicode: false,
      encoding: 'GSM-7',
      charCount,
      segmentCount,
      maxCharsPerCurrentSegment: segmentCount === 1 ? singleLimit : multiLimit,
      charsLeftInCurrentSegment,
      maxRecommendedSegments,
      isOverLimit,
      warning:
        segmentCount > 1
          ? `پیامک به ${segmentCount} پارت تقسیم می‌گردد.`
          : undefined,
      costMultiplier: segmentCount
    }
  }
}
