export const DEFAULT_TAX_RATE_PERCENT = 10;

export function normalizeTaxRatePercent(
  raw: unknown,
  fallback: number = DEFAULT_TAX_RATE_PERCENT
): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    return fallback;
  }
  return Math.round(num * 100) / 100;
}

export interface TaxBreakdown {
  baseToman: number;
  taxRatePercent: number;
  taxAmountToman: number;
  taxAmountRial: number;
  finalTotalToman: number;
  finalTotalRial: number;
}

export function calculateTaxBreakdown(
  basePriceToman: number,
  ratePercent: unknown = DEFAULT_TAX_RATE_PERCENT
): TaxBreakdown {
  const baseToman = Math.max(0, Math.round(Number(basePriceToman) || 0));
  const taxRatePercent = normalizeTaxRatePercent(ratePercent, DEFAULT_TAX_RATE_PERCENT);
  const taxAmountToman = baseToman > 0 ? Math.round((baseToman * taxRatePercent) / 100) : 0;
  const taxAmountRial = taxAmountToman * 10;
  const finalTotalToman = baseToman + taxAmountToman;
  const finalTotalRial = finalTotalToman * 10;
  return {
    baseToman,
    taxRatePercent,
    taxAmountToman,
    taxAmountRial,
    finalTotalToman,
    finalTotalRial,
  };
}

export interface OrderTaxBreakdown {
  hasStoredTax: boolean;
  baseToman: number;
  taxRatePercent: number;
  taxAmountToman: number;
  totalToman: number;
}

export function extractOrderTaxBreakdown(order: any): OrderTaxBreakdown {
  const rawTotalToman =
    typeof order?.amountToman === 'number' && Number.isFinite(order.amountToman)
      ? Math.round(order.amountToman)
      : Math.round((Number(order?.amount) || 0) / 10);
  const totalToman = Math.max(0, rawTotalToman);

  if (
    typeof order?.taxRatePercent === 'number' &&
    Number.isFinite(order.taxRatePercent) &&
    typeof order?.taxAmountToman === 'number' &&
    Number.isFinite(order.taxAmountToman)
  ) {
    const taxAmountToman = Math.max(0, Math.round(order.taxAmountToman));
    const baseToman =
      typeof order?.subtotalBeforeTaxToman === 'number' &&
      Number.isFinite(order.subtotalBeforeTaxToman)
        ? Math.max(0, Math.round(order.subtotalBeforeTaxToman))
        : Math.max(0, totalToman - taxAmountToman);

    return {
      hasStoredTax: true,
      baseToman,
      taxRatePercent: normalizeTaxRatePercent(order.taxRatePercent, 0),
      taxAmountToman,
      totalToman,
    };
  }

  return {
    hasStoredTax: false,
    baseToman: totalToman,
    taxRatePercent: 0,
    taxAmountToman: 0,
    totalToman,
  };
}
