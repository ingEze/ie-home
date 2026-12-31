import { describe, expect, it } from 'vitest';
import { parseDecimal } from '../src/lib/money';
import { analyze, costBreakdown, lotProfit, priceForMargin, sale, unitsToRecover } from '../src/lib/pricing';
import { evaluateOffer } from '../src/lib/promotions';
import { splitEvenly, summarize } from '../src/lib/dashboard';
import { defaultData, parseAppData } from '../src/lib/storage';
import { emptyForm, formFromProduct, parseProductForm } from '../src/lib/validation';
import type { Product } from '../src/lib/types';

const settings = defaultData().settings;
const category = settings.categories[0]!;

const product: Product = {
  id: 'p1',
  updatedAt: '2026-01-01T00:00:00Z',
  name: 'Florero',
  categoryId: category.id,
  strategy: 'balanced',
  unitCost: 100_000,
  quantity: 10,
  logistics: 50_000,
  hours: 2,
  hourValue: 20_000,
  lotExtras: 10_000,
  unitPackaging: 5_000,
  saleCommissionBps: 1000,
  paymentCommissionBps: 500,
  fixedFee: 2_000,
  intendedPrice: 160_000,
};

describe('costos', () => {
  it('distribuye los gastos compartidos', () => {
    const costs = costBreakdown(product);
    expect(costs.acquisitionTotal).toBe(1_100_000);
    expect(costs.investmentTotal).toBe(1_150_000);
    expect(costs.unitCost).toBe(115_000);
  });
  it('redondea el costo unitario hacia arriba', () => {
    const costs = costBreakdown({ ...product, quantity: 3, unitCost: 100, logistics: 100, hours: 0, lotExtras: 0, unitPackaging: 0 });
    expect(costs.unitCost).toBe(134);
    expect(costs.acquisitionTotal).toBe(400);
  });
});

describe('precios', () => {
  it('calcula ganancia con comisión y gasto fijo', () => {
    const result = sale(160_000, 115_000, 1500, 2_000);
    expect(result.commission).toBe(24_000);
    expect(result.profit).toBe(19_000);
  });
  it('el precio mínimo es el primero sin pérdida', () => {
    for (const commission of [0, 333, 1500, 9900]) {
      const price = priceForMargin(115_000, commission, 2_000, 0)!;
      expect(sale(price, 115_000, commission, 2_000).profit).toBeGreaterThanOrEqual(0);
      expect(sale(price - 1, 115_000, commission, 2_000).profit).toBeLessThan(0);
    }
  });
  it('las estrategias alcanzan su margen y quedan ordenadas', () => {
    const { recommendations } = analyze(product, category, 1000);
    for (const key of ['fast', 'balanced', 'premium'] as const) {
      expect(recommendations[key]!.marginBps).toBeGreaterThanOrEqual(category.margins[key]);
      expect(recommendations[key]!.price % 1000).toBe(0);
    }
    expect(recommendations.fast!.price).toBeLessThan(recommendations.balanced!.price);
    expect(recommendations.balanced!.price).toBeLessThan(recommendations.premium!.price);
  });
  it('avisa cuando el margen es imposible', () => {
    expect(priceForMargin(100, 6000, 0, 4000)).toBeNull();
  });
  it('calcula ganancia del lote y unidades para recuperar', () => {
    const costs = costBreakdown(product);
    expect(lotProfit(costs, 160_000, 10)).toBe(190_000);
    expect(unitsToRecover(costs, 160_000)).toBe(9);
  });
});

describe('promociones', () => {
  it('cobra el gasto fijo una vez por venta', () => {
    const result = evaluateOffer([{ product, units: 2, listPrice: 160_000 }], 300_000, settings.categories);
    expect(result.cost).toBe(230_000);
    expect(result.profit).toBe(300_000 - 45_000 - 2_000 - 230_000);
    expect(result.health).toBe('low');
  });
  it('detecta pérdidas', () => {
    const result = evaluateOffer([{ product, units: 3, listPrice: 160_000 }], 300_000, settings.categories);
    expect(result.health).toBe('loss');
  });
});

describe('panel', () => {
  it('reparte sin perder centavos', () => {
    expect(splitEvenly(100, 3)).toEqual([34, 33, 33]);
    const summary = summarize([product], settings);
    expect(summary.reinvest + summary.distribution).toBe(summary.profit);
    expect(summary.shares.reduce((a, b) => a + b, 0)).toBe(summary.distribution);
    expect(summary.revenue - summary.fees - summary.investment).toBe(summary.profit);
  });
  it('no distribuye pérdidas', () => {
    const summary = summarize([{ ...product, intendedPrice: 1_000 }], settings);
    expect(summary.profit).toBeLessThan(0);
    expect(summary.distribution).toBe(0);
    expect(summary.unrecoverable).toBe(1);
  });
});

describe('validación', () => {
  it('interpreta formatos argentinos', () => {
    expect(parseDecimal('1.234,56')).toBe(1234.56);
    expect(parseDecimal('1.500')).toBe(1500);
    expect(parseDecimal('12.5')).toBe(12.5);
    expect(parseDecimal('0.125')).toBe(0.125);
    expect(parseDecimal('1,234.5')).toBeNaN();
    expect(parseDecimal('-4')).toBeNaN();
  });
  it('rechaza datos incompletos', () => {
    const { input, errors } = parseProductForm(emptyForm('hogar'));
    expect(input).toBeNull();
    expect(errors.unitCost).toBeDefined();
    expect(errors.quantity).toBeDefined();
  });
  it('conserva los valores al editar', () => {
    const { id: _id, updatedAt: _date, ...expected } = product;
    expect(parseProductForm(formFromProduct(product)).input).toEqual(expected);
  });
  it('rechaza archivos de respaldo inválidos', () => {
    expect(() => parseAppData('{"version":2}')).toThrow();
    expect(parseAppData(JSON.stringify(defaultData())).settings.reinvestBps).toBe(7000);
  });
});
