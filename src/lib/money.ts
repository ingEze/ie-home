import type { Currency } from './types';

export const BPS = 10_000;

export const ceilDiv = (a: number, b: number): number => Math.floor((a + b - 1) / b);

export const percentOf = (cents: number, bps: number): number => Math.round((cents * bps) / BPS);

export const roundUpTo = (cents: number, step: number): number => ceilDiv(cents, step) * step;

export const ratioBps = (part: number, whole: number): number =>
  whole === 0 ? 0 : Math.round((part * BPS) / whole);

export function formatMoney(cents: number, currency: Currency): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatPercent(bps: number): string {
  return `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(bps / 100)} %`;
}

export function parseDecimal(raw: string): number | null {
  const text = raw.trim().replace(/[\s$]/g, '');
  if (text === '') return null;
  let normalized = text;
  if (text.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d*$/.test(text)) return Number.NaN;
    normalized = text.replace(/\./g, '').replace(',', '.');
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) {
    normalized = text.replace(/\./g, '');
  }
  return /^(\d+(\.\d*)?|\.\d+)$/.test(normalized) ? Number(normalized) : Number.NaN;
}

export const toInputText = (value: number): string => String(value).replace('.', ',');

export const centsToInput = (cents: number): string => toInputText(cents / 100);
