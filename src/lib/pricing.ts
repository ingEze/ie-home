import { BPS, ceilDiv, percentOf, ratioBps, roundUpTo } from './money';
import type { Category, ProductInput, Strategy } from './types';

export const STRATEGIES: { id: Strategy; label: string; hint: string }[] = [
  { id: 'fast', label: 'Venta rápida', hint: 'Prioriza rotar el stock' },
  { id: 'balanced', label: 'Equilibrado', hint: 'Rentabilidad razonable' },
  { id: 'premium', label: 'Mayor rentabilidad', hint: 'Prioriza ganancia por unidad' },
];

export interface CostBreakdown {
  purchaseTotal: number;
  timeCost: number;
  sharedTotal: number;
  acquisitionTotal: number;
  packagingTotal: number;
  investmentTotal: number;
  sharedPerUnit: number;
  unitCost: number;
  commissionBps: number;
  fixedFee: number;
}

export interface SaleResult {
  price: number;
  commission: number;
  fixedFee: number;
  cost: number;
  profit: number;
  marginBps: number;
  returnBps: number;
}

export function costBreakdown(input: ProductInput): CostBreakdown {
  const purchaseTotal = input.unitCost * input.quantity;
  const timeCost = Math.round(input.hours * input.hourValue);
  const sharedTotal = input.logistics + timeCost + input.lotExtras;
  const acquisitionTotal = purchaseTotal + sharedTotal;
  const packagingTotal = input.unitPackaging * input.quantity;
  return {
    purchaseTotal,
    timeCost,
    sharedTotal,
    acquisitionTotal,
    packagingTotal,
    investmentTotal: acquisitionTotal + packagingTotal,
    sharedPerUnit: ceilDiv(sharedTotal, input.quantity),
    unitCost: ceilDiv(acquisitionTotal, input.quantity) + input.unitPackaging,
    commissionBps: input.saleCommissionBps + input.paymentCommissionBps,
    fixedFee: input.fixedFee,
  };
}

export function sale(price: number, cost: number, commissionBps: number, fixedFee: number): SaleResult {
  const commission = percentOf(price, commissionBps);
  const profit = price - commission - fixedFee - cost;
  return {
    price,
    commission,
    fixedFee,
    cost,
    profit,
    marginBps: ratioBps(profit, price),
    returnBps: ratioBps(profit, cost),
  };
}

export function priceForMargin(
  cost: number,
  commissionBps: number,
  fixedFee: number,
  marginBps: number,
): number | null {
  const available = BPS - commissionBps - marginBps;
  if (available <= 0) return null;
  const reaches = (price: number) =>
    price - percentOf(price, commissionBps) - fixedFee - cost >= Math.ceil((price * marginBps) / BPS);
  let price = ceilDiv((cost + fixedFee) * BPS, available);
  while (price > 0 && reaches(price - 1)) price -= 1;
  while (!reaches(price)) price += 1;
  return price;
}

export interface Analysis {
  costs: CostBreakdown;
  minimumPrice: number | null;
  recommendations: Record<Strategy, SaleResult | null>;
  recommended: SaleResult | null;
  intended: SaleResult | null;
}

export function analyze(input: ProductInput, category: Category, roundingStep: number): Analysis {
  const costs = costBreakdown(input);
  const { unitCost, commissionBps, fixedFee } = costs;
  const recommend = (strategy: Strategy): SaleResult | null => {
    const price = priceForMargin(unitCost, commissionBps, fixedFee, category.margins[strategy]);
    return price === null ? null : sale(roundUpTo(price, roundingStep), unitCost, commissionBps, fixedFee);
  };
  const recommendations = {
    fast: recommend('fast'),
    balanced: recommend('balanced'),
    premium: recommend('premium'),
  };
  return {
    costs,
    minimumPrice: priceForMargin(unitCost, commissionBps, fixedFee, 0),
    recommendations,
    recommended: recommendations[input.strategy],
    intended:
      input.intendedPrice === null ? null : sale(input.intendedPrice, unitCost, commissionBps, fixedFee),
  };
}

export function lotProfit(costs: CostBreakdown, price: number, quantity: number): number {
  const perSale = percentOf(price, costs.commissionBps) + costs.fixedFee;
  return (price - perSale) * quantity - costs.investmentTotal;
}

export function unitsToRecover(costs: CostBreakdown, price: number): number | null {
  const contribution = price - percentOf(price, costs.commissionBps) - costs.fixedFee;
  return contribution <= 0 ? null : ceilDiv(costs.investmentTotal, contribution);
}
