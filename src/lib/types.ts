export type Strategy = 'fast' | 'balanced' | 'premium';

export type Currency = 'ARS' | 'USD';

export interface Category {
  id: string;
  name: string;
  margins: Record<Strategy, number>;
  minMarginBps: number;
  updatedBy?: string;
}

export interface ProductInput {
  name: string;
  categoryId: string;
  strategy: Strategy;
  unitCost: number;
  quantity: number;
  logistics: number;
  hours: number;
  hourValue: number;
  lotExtras: number;
  unitPackaging: number;
  saleCommissionBps: number;
  paymentCommissionBps: number;
  fixedFee: number;
  intendedPrice: number | null;
}

export interface Product extends ProductInput {
  id: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface Settings {
  currency: Currency;
  roundingStep: number;
  reinvestBps: number;
  packagingBps: number;
  partnerShareBps: number;
  partners: number;
  categories: Category[];
  updatedBy?: string;
}

export type PaymentMethod = 'cash' | 'transfer';

export interface Sale {
  id: string;
  date: string;
  description: string;
  amountCents: number;
  investedCents: number;
  recoveredCents: number;
  paymentMethod: PaymentMethod;
  pendingPayment: boolean
  customerName: string
  customerPhone: string
  updatedBy?: string
}

export interface ActivityLog {
  id: string
  actorName: string
  actorEmail: string
  action: string
  entityType: string
  entityId: string
  description: string
  createdAt: string
}

export interface AppData {
  version: 1;
  settings: Settings;
  products: Product[];
  sales: Sale[];
}
