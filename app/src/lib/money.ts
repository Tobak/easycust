import { locale } from './i18n';
import type { Line } from './types';

/** Added up in whole cents, so twenty lines of 0.10 come to exactly 2.00. */
export function totals(lines: Line[], taxRate: number): { net: number; tax: number; total: number } {
  const net = lines.reduce((sum, l) => sum + Math.round((l.qty * l.price + Number.EPSILON) * 100), 0);
  const tax = Math.round((net * taxRate) / 100);
  return { net: net / 100, tax: tax / 100, total: (net + tax) / 100 };
}
export function money(amount: number, currency: string, whole = false): string {
  try {
    return new Intl.NumberFormat(locale(), {
      style: 'currency', currency, ...(whole ? { maximumFractionDigits: 0 } : {}),
    }).format(amount);
  } catch {
    return `${amount.toFixed(whole ? 0 : 2)} ${currency}`; // a currency code nobody knows
  }
}
