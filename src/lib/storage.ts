import { z } from 'zod';
import { LIMITS } from './validation';
import type { AppData, Category } from './types';

const cents = z.number().int().min(0).max(LIMITS.money * 100);
const bps = z.number().int().min(0).max(10_000);
const margin = z.number().int().min(0).max(9_000);

const saleSchema = z.object({
  id: z.string().min(1),
  date: z.string(),
  description: z.string().max(120),
  amountCents: cents,
  investedCents: cents,
  recoveredCents: cents,
  paymentMethod: z.enum(['cash', 'transfer']),
  pendingPayment: z.boolean().default(false),
  customerName: z.string().max(80).default(''),
  customerPhone: z.string().max(40).default(''),
  updatedBy: z.string().max(40).optional(),
});

const categorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  margins: z.object({ fast: margin, balanced: margin, premium: margin }),
  minMarginBps: margin,
  updatedBy: z.string().max(40).optional(),
});

const productSchema = z.object({
  id: z.string().min(1),
  updatedAt: z.string(),
  name: z.string().max(80),
  categoryId: z.string(),
  strategy: z.enum(['fast', 'balanced', 'premium']),
  unitCost: cents,
  quantity: z.number().int().min(1).max(LIMITS.quantity),
  logistics: cents,
  hours: z.number().min(0).max(LIMITS.hours),
  hourValue: cents,
  lotExtras: cents,
  unitPackaging: cents,
  saleCommissionBps: bps,
  paymentCommissionBps: bps,
  fixedFee: cents,
  intendedPrice: cents.nullable(),
  updatedBy: z.string().max(40).optional(),
});

export const appDataSchema = z.object({
  version: z.literal(1),
  settings: z.object({
    currency: z.enum(['ARS', 'USD']),
    roundingStep: z.number().int().min(1).max(100_000),
    reinvestBps: bps,
    packagingBps: bps.default(1_000),
    partnerShareBps: bps.default(2_000),
    partners: z.number().int().min(1).max(20),
    categories: z.array(categorySchema).min(1),
    updatedBy: z.string().max(40).optional(),
  }),
  products: z.array(productSchema),
  sales: z.array(saleSchema).default([]),
});

const defaultCategory = (id: string, name: string): Category => ({
  id,
  name,
  margins: { fast: 1500, balanced: 3000, premium: 4500 },
  minMarginBps: 1000,
});

export const defaultData = (): AppData => ({
  version: 1,
  settings: {
    currency: 'ARS',
    roundingStep: 1000,
    reinvestBps: 7000,
    packagingBps: 1000,
    partnerShareBps: 2000,
    partners: 2,
    categories: [
      defaultCategory('hogar', 'Hogar'),
      defaultCategory('decoracion', 'Decoración'),
      defaultCategory('variedades', 'Variedades'),
    ],
  },
  products: [],
  sales: [],
});

export function parseAppData(text: string): AppData {
  return appDataSchema.parse(JSON.parse(text));
}

export interface DataRepository {
  load(): Promise<{ data: AppData; recovered: boolean }>;
  save(data: AppData): Promise<void>;
}

export const STORAGE_KEY = 'ie-home:data';

export const localRepository: DataRepository = {
  async load() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { data: defaultData(), recovered: false };
    try {
      return { data: parseAppData(stored), recovered: false };
    } catch {
      localStorage.setItem(`${STORAGE_KEY}:respaldo`, stored);
      return { data: defaultData(), recovered: true };
    }
  },
  async save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },
};
