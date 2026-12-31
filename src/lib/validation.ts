import { parseDecimal, centsToInput, toInputText } from './money';
import type { ProductInput, Strategy } from './types';

export const LIMITS = { money: 100_000_000, quantity: 100_000, hours: 10_000, percent: 99 };

export interface ProductForm {
  name: string;
  categoryId: string;
  strategy: Strategy;
  unitCost: string;
  quantity: string;
  logistics: string;
  hours: string;
  hourValue: string;
  lotExtras: string;
  unitPackaging: string;
  saleCommission: string;
  paymentCommission: string;
  fixedFee: string;
  intendedPrice: string;
}

export type FormErrors = Partial<Record<keyof ProductForm, string>>;

export const emptyForm = (categoryId: string): ProductForm => ({
  name: '',
  categoryId,
  strategy: 'balanced',
  unitCost: '',
  quantity: '',
  logistics: '',
  hours: '',
  hourValue: '',
  lotExtras: '',
  unitPackaging: '',
  saleCommission: '',
  paymentCommission: '',
  fixedFee: '',
  intendedPrice: '',
});

export function formFromProduct(product: ProductInput): ProductForm {
  const money = (cents: number) => (cents === 0 ? '' : centsToInput(cents));
  const percent = (bps: number) => (bps === 0 ? '' : toInputText(bps / 100));
  return {
    name: product.name,
    categoryId: product.categoryId,
    strategy: product.strategy,
    unitCost: centsToInput(product.unitCost),
    quantity: String(product.quantity),
    logistics: money(product.logistics),
    hours: product.hours === 0 ? '' : toInputText(product.hours),
    hourValue: money(product.hourValue),
    lotExtras: money(product.lotExtras),
    unitPackaging: money(product.unitPackaging),
    saleCommission: percent(product.saleCommissionBps),
    paymentCommission: percent(product.paymentCommissionBps),
    fixedFee: money(product.fixedFee),
    intendedPrice: product.intendedPrice === null ? '' : centsToInput(product.intendedPrice),
  };
}

export function readNumber(raw: string, max: number, required = false): { value: number; error?: string } {
  const parsed = parseDecimal(raw);
  if (parsed === null) return required ? { value: 0, error: 'Completar este dato' } : { value: 0 };
  if (Number.isNaN(parsed)) return { value: 0, error: 'Ingresar un número válido, sin signo negativo' };
  if (parsed > max) return { value: 0, error: `El máximo permitido es ${max.toLocaleString('es-AR')}` };
  return { value: parsed };
}

export function parseProductForm(form: ProductForm): { input: ProductInput | null; errors: FormErrors } {
  const errors: FormErrors = {};
  const read = (key: keyof ProductForm, max: number, required = false) => {
    const { value, error } = readNumber(form[key], max, required);
    if (error) errors[key] = error;
    return value;
  };
  const cents = (key: keyof ProductForm, required = false) => Math.round(read(key, LIMITS.money, required) * 100);
  const bps = (key: keyof ProductForm) => Math.round(read(key, LIMITS.percent) * 100);

  const input: ProductInput = {
    name: form.name.trim().slice(0, 80),
    categoryId: form.categoryId,
    strategy: form.strategy,
    unitCost: cents('unitCost', true),
    quantity: read('quantity', LIMITS.quantity, true),
    logistics: cents('logistics'),
    hours: read('hours', LIMITS.hours),
    hourValue: cents('hourValue'),
    lotExtras: cents('lotExtras'),
    unitPackaging: cents('unitPackaging'),
    saleCommissionBps: bps('saleCommission'),
    paymentCommissionBps: bps('paymentCommission'),
    fixedFee: cents('fixedFee'),
    intendedPrice: form.intendedPrice.trim() === '' ? null : cents('intendedPrice'),
  };

  if (!errors.unitCost && input.unitCost <= 0) errors.unitCost = 'El costo debe ser mayor que cero';
  if (!errors.quantity && (!Number.isInteger(input.quantity) || input.quantity < 1)) {
    errors.quantity = 'Ingresar una cantidad entera desde 1';
  }
  if (!errors.intendedPrice && input.intendedPrice !== null && input.intendedPrice <= 0) {
    errors.intendedPrice = 'El precio debe ser mayor que cero';
  }
  if (input.saleCommissionBps + input.paymentCommissionBps > LIMITS.percent * 100) {
    errors.paymentCommission = 'Las comisiones sumadas no pueden superar 99 %';
  }
  if (!form.categoryId) errors.categoryId = 'Elegir una categoría';
  return { input: Object.keys(errors).length === 0 ? input : null, errors };
}
