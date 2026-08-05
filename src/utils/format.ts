import type { UnitType } from '../types/invoice';

const numberFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

const dateFormatter = new Intl.DateTimeFormat('ar-EG', {
  year: 'numeric',
  month: 'short',
  day: 'numeric'
});

export function formatNumber(value?: number, fallback = '—'): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return fallback;
  return numberFormatter.format(value);
}

export function formatCurrency(value?: number, fallback = '—'): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return fallback;
  return `${formatNumber(value)} ج`;
}

export function formatPercent(value?: number, fallback = '—'): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return fallback;
  return `${formatNumber(Math.abs(value))}%`;
}

export function formatDate(value?: string): string {
  if (!value) return 'غير متاح';
  const date = new Date(value);
  if (!Number.isNaN(date.getTime())) return dateFormatter.format(date);
  return value;
}

export function unitLabel(unit: UnitType): string {
  if (unit === 'carton') return 'كرتونة';
  if (unit === 'piece') return 'قطعة';
  return 'مراجعة الوحدة';
}

export function cleanNumericInput(value: string): number | undefined {
  const normalized = value
    .replace(/[٠١٢٣٤٥٦٧٨٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[٬,]/g, '')
    .trim();

  if (normalized === '') return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
}
