import { summarize } from '../lib/dashboard';
import { formatMoney } from '../lib/money';
import { useStore } from './useStore';
import { Empty, Figure, Loading, Notice } from './ui';

export default function DashboardApp() {
  const { data, error } = useStore();
  if (!data) return <Loading error={error} />;
  if (data.products.length === 0) {
    return (
      <Empty title="El panel está vacío">
        <p>Guardá productos para ver la inversión, los ingresos y la distribución de ganancias.</p>
        <a className="btn btn-primary mt-5" href="/">Calcular un producto</a>
      </Empty>
    );
  }
  const summary = summarize(data.products, data.settings);
  const money = (cents: number) => formatMoney(cents, data.settings.currency);
  const largest = Math.max(1, ...summary.rows.map((row) => Math.abs(row.profit)));
  const parts = [
    { label: 'Recupero de inversión', value: summary.investment, color: 'bg-cost' },
    { label: 'Comisiones y gastos por venta', value: summary.fees, color: 'bg-fee' },
    { label: 'Reinversión', value: summary.reinvest, color: 'bg-brand' },
    { label: 'Reparto entre socios', value: summary.distribution, color: 'bg-share' },
  ];
  const whole = parts.reduce((sum, part) => sum + part.value, 0);

  return (
    <div className="space-y-4">
      {summary.skipped.length > 0 && <Notice tone="warn">{summary.skipped.length} productos no se incluyen porque sus márgenes no permiten calcular un precio.</Notice>}
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {[
          <Figure key="i" label="Inversión total" value={money(summary.investment)} note={`Incluye ${money(summary.timeCost)} de tiempo`} />,
          <Figure key="r" label="Ingresos estimados" value={money(summary.revenue)} note="Si se vende todo el stock" />,
          <Figure key="p" label="Ganancia potencial" value={money(summary.profit)} negative={summary.profit < 0} />,
          <Figure key="u" label="Unidades compradas" value={summary.units.toLocaleString('es-AR')} />,
          <Figure key="b" label="Unidades para recuperar" value={summary.recoverUnits.toLocaleString('es-AR')}
            note={summary.unrecoverable ? `${summary.unrecoverable} productos no recuperan su inversión y no suman acá` : 'Sumadas producto por producto'} />,
          <Figure key="c" label="Comisiones y gastos por venta" value={money(summary.fees)} />,
        ].map((figure, index) => <div key={index} className="bg-white p-5">{figure}</div>)}
      </dl>

      <section className="panel">
        <h2 className="font-semibold">Destino de cada peso que ingresa</h2>
        {summary.profit < 0 && <div className="mt-3"><Notice tone="danger">El conjunto proyecta una pérdida de {money(-summary.profit)}. No hay ganancias para distribuir.</Notice></div>}
        {summary.profit >= 0 && (
          <div className="mt-4 flex h-6 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
            {parts.filter((part) => part.value > 0).map((part) => <div key={part.label} className={part.color} style={{ flexGrow: part.value, flexBasis: 0 }} />)}
          </div>
        )}
        {summary.profit >= 0 && (
          <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            {parts.map((part) => (
              <li key={part.label} className="flex items-center gap-2">
                <span className={`size-3 shrink-0 rounded-sm ${part.color}`} />
                <span className="flex-1">{part.label}</span>
                <strong>{money(part.value)}</strong>
                <span className="w-12 text-right text-muted">{whole ? Math.round((part.value / whole) * 100) : 0} %</span>
              </li>
            ))}
          </ul>
        )}
        {summary.distribution > 0 && (
          <p className="mt-4 border-t border-line pt-4 text-sm">
            {summary.shares.length === 1 ? 'Para un socio' : `Entre ${summary.shares.length} socios`}: {summary.shares.map(money).join(' / ')}. <a className="font-semibold text-brand underline" href="/settings">Cambiar porcentajes</a>
          </p>
        )}
      </section>

      <section className="panel">
        <h2 className="mb-4 font-semibold">Ganancia potencial por producto</h2>
        <ul className="space-y-4">
          {[...summary.rows].sort((a, b) => b.profit - a.profit).map((row) => (
            <li key={row.product.id}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 break-words">{row.product.name || 'Sin nombre'}</span>
                <strong className={row.profit < 0 ? 'text-danger' : ''}>{money(row.profit)}</strong>
              </div>
              <div className="mt-1 h-2.5 rounded bg-canvas">
                <div className={`h-full rounded ${row.profit < 0 ? 'bg-danger' : 'bg-brand'}`} style={{ width: `${(Math.abs(row.profit) / largest) * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted">{row.source === 'intended' ? 'Con tu precio' : 'Con precio recomendado'}: {money(row.price)}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
