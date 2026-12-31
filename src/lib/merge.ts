import type { AppData } from './types';

export function mergeData(target: AppData, source: AppData): AppData {
  const categories = [...target.settings.categories];
  const ids = new Map<string, string>();
  for (const category of source.settings.categories) {
    const match = categories.find(
      (item) => item.id === category.id || item.name.toLowerCase() === category.name.toLowerCase(),
    );
    if (match) ids.set(category.id, match.id);
    else categories.push(category);
  }
  const existing = new Set(target.products.map((item) => item.id));
  const added = source.products
    .filter((item) => !existing.has(item.id))
    .map((item) => ({ ...item, categoryId: ids.get(item.categoryId) ?? item.categoryId }));
  return {
    version: 1,
    settings: { ...target.settings, categories },
    products: [...target.products, ...added],
    sales: [...target.sales, ...source.sales.filter((sale) => !target.sales.some((item) => item.id === sale.id))],
  };
}
