import { BPS, percentOf } from './money';
import { analyze, lotProfit, unitsToRecover } from './pricing';
import type { Product, Settings } from './types';

export interface ProductSummary {
  product: Product;
  price: number;
  source: 'intended' | 'recommended';
  investment: number;
  timeCost: number;
  revenue: number;
  fees: number;
  profit: number;
  recoverUnits: number | null;
}

export interface Summary {
  rows: ProductSummary[];
  skipped: Product[];
  investment: number;
  timeCost: number;
  revenue: number;
  fees: number;
  profit: number;
  units: number;
  recoverUnits: number;
  unrecoverable: number;
  reinvest: number;
  distribution: number;
  shares: number[];
}

export function referencePrice(product: Product, settings: Settings): number | null {
  if (product.intendedPrice !== null) return product.intendedPrice;
  const category = settings.categories.find((item) => item.id === product.categoryId);
  if (!category) return null;
  return analyze(product, category, settings.roundingStep).recommended?.price ?? null;
}

export function splitEvenly(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const remainder = total - base * parts;
  return Array.from({ length: parts }, (_, index) => base + (index < remainder ? 1 : 0));
}

export function summarize(products: Product[], settings: Settings): Summary {
  const rows: ProductSummary[] = [];
  const skipped: Product[] = [];
  for (const product of products) {
    const category = settings.categories.find((item) => item.id === product.categoryId);
    const price = referencePrice(product, settings);
    if (!category || price === null) {
      skipped.push(product);
      continue;
    }
    const { costs } = analyze(product, category, settings.roundingStep);
    const recover = unitsToRecover(costs, price);
    rows.push({
      product,
      price,
      source: product.intendedPrice === null ? 'recommended' : 'intended',
      investment: costs.investmentTotal,
      timeCost: costs.timeCost,
      revenue: price * product.quantity,
      fees: (percentOf(price, costs.commissionBps) + costs.fixedFee) * product.quantity,
      profit: lotProfit(costs, price, product.quantity),
      recoverUnits: recover !== null && recover <= product.quantity ? recover : null,
    });
  }
  const sum = (pick: (row: ProductSummary) => number) => rows.reduce((total, row) => total + pick(row), 0);
  const profit = sum((row) => row.profit);
  const distributable = Math.max(profit, 0);
  const reinvest = percentOf(distributable, Math.min(settings.reinvestBps, BPS));
  const distribution = distributable - reinvest;
  return {
    rows,
    skipped,
    investment: sum((row) => row.investment),
    timeCost: sum((row) => row.timeCost),
    revenue: sum((row) => row.revenue),
    fees: sum((row) => row.fees),
    profit,
    units: sum((row) => row.product.quantity),
    recoverUnits: sum((row) => row.recoverUnits ?? 0),
    unrecoverable: rows.filter((row) => row.recoverUnits === null).length,
    reinvest,
    distribution,
    shares: splitEvenly(distribution, settings.partners),
  };
}
