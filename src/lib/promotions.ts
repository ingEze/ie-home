import { ceilDiv, percentOf, ratioBps } from './money';
import { costBreakdown, sale, type SaleResult } from './pricing';
import type { Category, Product } from './types';

export interface SaleLine {
  product: Product;
  units: number;
  listPrice: number;
}

export type Health = 'loss' | 'low' | 'ok';

export interface OfferResult extends SaleResult {
  listTotal: number;
  discountBps: number;
  minMarginBps: number;
  health: Health;
  units: number;
}

export const discountedPrice = (price: number, discountBps: number): number =>
  price - percentOf(price, discountBps);

export function healthOf(result: SaleResult, minMarginBps: number): Health {
  if (result.profit < 0) return 'loss';
  return result.marginBps < minMarginBps ? 'low' : 'ok';
}

export function evaluateOffer(lines: SaleLine[], price: number, categories: Category[]): OfferResult {
  let cost = 0;
  let commissionBps = 0;
  let fixedFee = 0;
  let listTotal = 0;
  let minMarginBps = 0;
  let units = 0;
  for (const { product, units: count, listPrice } of lines) {
    const costs = costBreakdown(product);
    cost += ceilDiv(costs.acquisitionTotal * count, product.quantity) + product.unitPackaging * count;
    commissionBps = Math.max(commissionBps, costs.commissionBps);
    fixedFee = Math.max(fixedFee, costs.fixedFee);
    listTotal += listPrice * count;
    units += count;
    const category = categories.find((item) => item.id === product.categoryId);
    minMarginBps = Math.max(minMarginBps, category?.minMarginBps ?? 0);
  }
  const result = sale(price, cost, commissionBps, fixedFee);
  return {
    ...result,
    listTotal,
    discountBps: ratioBps(listTotal - price, listTotal),
    minMarginBps,
    health: healthOf(result, minMarginBps),
    units,
  };
}
