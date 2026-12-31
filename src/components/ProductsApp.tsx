import { useState } from 'react';
import { referencePrice } from '../lib/dashboard';
import { formatMoney, formatPercent } from '../lib/money';
import { costBreakdown, sale } from '../lib/pricing';
import { useStore } from './useStore';
import { Empty, Figure, Loading, Notice } from './ui';

export default function ProductsApp() {
  const { data, error, update } = useStore();
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState('');
  if (!data) return <Loading error={error} />;
  const { settings, products } = data;
  if (products.length === 0) {
    return (
      <Empty title="Todavía no hay productos">
        <p>Guardá un cálculo para compararlo, armar promociones y verlo en el panel.</p>
        <a className="btn btn-primary mt-5" href="/">Calcular un producto</a>
      </Empty>
    );
  }
  const visible = products.filter((item) => (item.name || 'Sin nombre').toLowerCase().includes(search.trim().toLowerCase()));
  const remove = async (id: string) => {
    await update((previous) => ({ ...previous, products: previous.products.filter((item) => item.id !== id) }));
    setPending('');
  };

  return (
    <div className="space-y-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <input className="field max-w-sm" type="search" aria-label="Buscar producto" placeholder="Buscar por nombre" value={search} onChange={(event) => setSearch(event.target.value)} />
      {visible.length === 0 && <p className="text-muted">Ningún producto coincide con la búsqueda.</p>}
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {visible.map((product) => {
          const costs = costBreakdown(product);
          const price = referencePrice(product, settings);
          const result = price === null ? null : sale(price, costs.unitCost, costs.commissionBps, costs.fixedFee);
          const category = settings.categories.find((item) => item.id === product.categoryId);
          return (
            <li key={product.id} className="grid min-w-0 gap-4 p-4 sm:p-5 md:grid-cols-[1.3fr_2fr_auto] md:items-center">
              <div className="min-w-0">
                <h2 className="font-semibold break-words">{product.name || 'Sin nombre'}</h2>
                <p className="text-sm text-muted">{category?.name}, {product.quantity} unidades</p>
                {product.updatedBy && <p className="text-xs text-muted">Última modificación: {product.updatedBy}</p>}
              </div>
              <dl className="grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <Figure label="Costo real" value={formatMoney(costs.unitCost, settings.currency)} />
                <Figure label={product.intendedPrice === null ? 'Recomendado' : 'Tu precio'} value={price === null ? 'Sin precio' : formatMoney(price, settings.currency)} />
                <Figure label="Margen" value={result ? formatPercent(result.marginBps) : '-'} negative={(result?.profit ?? 0) < 0} />
              </dl>
              <div className="flex flex-wrap gap-2">
                <a className="btn btn-secondary flex-1 sm:flex-none" href={`/?id=${encodeURIComponent(product.id)}`}>Editar</a>
                {pending === product.id ? (
                  <>
                    <button type="button" className="btn btn-danger flex-1 sm:flex-none" onClick={() => void remove(product.id)}>Confirmar</button>
                    <button type="button" className="btn btn-secondary flex-1 sm:flex-none" onClick={() => setPending('')}>Cancelar</button>
                  </>
                ) : (
                  <button type="button" className="btn btn-danger flex-1 sm:flex-none" onClick={() => setPending(product.id)}>Eliminar</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
