import type { Analysis } from '../pricing';
import type { Category, ProductInput } from '../types';

export interface AdvisorContext {
  input: ProductInput;
  category: Category;
  analysis: Analysis;
}

export interface Advisor {
  source: 'rules' | 'ai';
  advise(context: AdvisorContext, signal?: AbortSignal): Promise<string[]>;
}
