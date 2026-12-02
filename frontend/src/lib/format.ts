import { getT, translateServerMessage } from '@/lib/i18n';
import { CURRENCIES, getCurrency } from '@/lib/region';

const NBSP = ' ';
const MAX_PRICE = 9_999_999_999;

/** Formats an amount in the currency chosen in Settings, like "4 500 Ft" or "45 €". */
export function formatMoney(value: number): string {
  const cents = Math.round(value * 100);
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const fraction = absolute % 100 === 0 ? '' : `,${String(absolute % 100).padStart(2, '0')}`;
  return `${cents < 0 ? '-' : ''}${whole}${fraction}${NBSP}${getCurrency().symbol}`;
}

/** @deprecated Use formatMoney. Kept so older call sites keep working. */
export const formatHuf = formatMoney;

export function currencySymbol(): string {
  return getCurrency().symbol;
}

/** Formats an ISO timestamp in the device's time zone, like "2026-10-15 13:17". */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Splits a price evenly into `count` shares that add up exactly to it, like the server
 * does for bundle sales: whole forints when the price is whole (10 000 / 3 -> 3 334, 3 333, 3 333).
 */
export function splitEvenly(total: number, count: number): number[] {
  const cents = Math.round(total * 100);
  const unit = cents % 100 === 0 ? 100 : 1;
  const units = cents / unit;
  const base = Math.floor(units / count);
  const remainder = units % count;
  return Array.from({ length: count }, (_, i) => ((base + (i < remainder ? 1 : 0)) * unit) / 100);
}

export function formatItemCount(count: number): string {
  return getT()(count === 1 ? 'count.item' : 'count.items', { count });
}

export function formatVisibleOf(visible: number, total: number): string {
  return getT()('count.of', { visible, total: formatItemCount(total) });
}

export function priceToInput(value: number | null | undefined): string {
  return value == null ? '' : String(value);
}

/**
 * Parses a price typed by the user. Accepts "4500", "4 500", "4500,5" and "4500 Ft" / "45 €".
 * An empty input gives `value: null`.
 */
export function parsePrice(input: string): { value: number | null; error?: string } {
  const aliases = Object.values(CURRENCIES)
    .flatMap((currency) => [currency.symbol, ...currency.aliases])
    .sort((a, b) => b.length - a.length);
  let stripped = input.trim();
  for (const token of aliases) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    stripped = stripped.replace(new RegExp(escaped, 'gi'), '');
  }
  const cleaned = stripped.replace(/[\s ]/g, '').replace(',', '.');
  if (cleaned === '') return { value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return { value: null, error: getT()('price.invalid') };
  }
  const value = Number(cleaned);
  if (value > MAX_PRICE) return { value: null, error: getT()('price.tooLarge') };
  return { value };
}

export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Checks for a real calendar date in YYYY-MM-DD format. */
export function isValidIsoDate(input: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
  const [year, month, day] = input.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** The message key for a sale date that can't be saved, or null when it is fine. */
export function soldDateProblem(
  input: string,
): 'itemForm.dateFormat' | 'itemForm.dateInvalid' | 'itemForm.dateFuture' | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return 'itemForm.dateFormat';
  if (!isValidIsoDate(input)) return 'itemForm.dateInvalid';
  return input > todayIso() ? 'itemForm.dateFuture' : null;
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && error.message) {
    return translateServerMessage(String(error.message));
  }
  return getT()('error.generic');
}
