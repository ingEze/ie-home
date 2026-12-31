import { useEffect, useState } from 'react';
import { advisor } from '../lib/advisor';
import { ruleAdvice } from '../lib/advisor/rules';
import { formatMoney, formatPercent } from '../lib/money';
import { analyze, lotProfit, STRATEGIES, unitsToRecover } from '../lib/pricing';
import type { Category, Currency, ProductInput, Strategy } from '../lib/types';
import { Figure, Notice } from './ui';

interface Props {
  input: ProductInput;
  category: Category;
  currency: Currency;
  roundingStep: number;
  onStrategy: (strategy: Strategy) => void;
  onPrice: (cents: number) => void;
}

export default function Results({ input, category, currency, roundingStep, onStrategy, onPrice }: Props) {
  const analysis = analyze(input, category, roundingStep);
  const { costs, minimumPrice, recommendations, recommended, intended } = analysis;
  const money = (cents: number) => formatMoney(cents, currency);
  const active = intended ?? recommended;
  const difference = intended && recommended ? intended.price - recommended.price : 0;
  const top = Math.max(recommendations.premium?.price ?? 0, intended?.price ?? 0, minimumPrice ?? 0, costs.unitCost);
  const sliderMax = Math.ceil((top * 1.3) / 100) * 100;
  const position = (value: number) => `${Math.min(100, (value / sliderMax) * 100)}%`;

  return (
    <div className="space-y-4">
      <section className="panel" aria-labelledby="result-title">
        <h2 id="result-title" className="text-sm font-medium text-muted">Precio recomendado</h2>
        <p className="mt-1 text-4xl font-bold tracking-tight break-words text-brand sm:text-5xl">
          {recommended ? money(recommended.price) : 'Sin precio posible'}
        </p>
        {recommended ? (
          <p className="mt-1 text-sm text-muted">Ganancia neta de {money(recommended.profit)} por unidad.</p>
        ) : (
          <div className="mt-3"><Notice tone="danger">El margen elegido más las comisiones llega al 100 %. Bajar el margen en Ajustes o revisar las comisiones.</Notice></div>
        )}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label="Estrategia de precio">
          {STRATEGIES.map((item) => (
            <button key={item.id} type="button" aria-pressed={input.strategy === item.id}
              onClick={() => onStrategy(item.id)}
              className="min-h-16 rounded-lg border border-line px-3 py-2 text-left aria-pressed:border-brand aria-pressed:bg-brand-soft">
              <span className="block text-xs leading-tight font-medium">{item.label}</span>
              <span className="mt-1 block text-sm font-bold break-words">{recommendations[item.id] ? money(recommendations[item.id]!.price) : 'No disponible'}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Recomendación calculada con los parámetros configurables de la categoría {category.name}. No son datos de mercado.</p>
      </section>

      {active && minimumPrice !== null && (
        <section className="panel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="price-slider" className="font-semibold">Probar un precio</label>
            <span className="text-2xl font-bold">{money(active.price)}</span>
          </div>
          <div className="relative mt-4 h-3 overflow-hidden rounded-full bg-brand-soft">
            <div className="absolute inset-y-0 left-0 bg-danger-soft" style={{ width: position(minimumPrice) }} />
            <div className="absolute inset-y-0 w-0.5 bg-danger" style={{ left: position(minimumPrice) }} />
            {recommended && <div className="absolute inset-y-0 w-0.5 bg-brand" style={{ left: position(recommended.price) }} />}
          </div>
          <input id="price-slider" type="range" className="h-11 w-full" min={0} max={sliderMax} step={100}
            value={active.price} aria-valuetext={money(active.price)}
            onChange={(event) => onPrice(Math.max(100, Number(event.target.value)))} />
          <p className="text-xs text-muted">La zona roja está por debajo del precio mínimo ({money(minimumPrice)}). La línea verde marca el recomendado.</p>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            <Figure label="Ganancia por unidad" value={money(active.profit)} negative={active.profit < 0} />
            <Figure label="Ganancia del lote" value={money(lotProfit(costs, active.price, input.quantity))} negative={lotProfit(costs, active.price, input.quantity) < 0} />
            <Figure label="Margen de ganancia" value={formatPercent(active.marginBps)} note="Sobre el precio" negative={active.marginBps < 0} />
            <Figure label="Rentabilidad" value={formatPercent(active.returnBps)} note="Sobre el costo real" negative={active.returnBps < 0} />
          </dl>
          {active.profit < 0 && <div className="mt-4"><Notice tone="danger">A este precio se pierden {money(-active.profit)} por unidad.</Notice></div>}
          {recommended && active.price !== recommended.price && (
            <button type="button" className="btn btn-secondary mt-4 w-full" onClick={() => onPrice(recommended.price)}>Usar el precio recomendado</button>
          )}
        </section>
      )}

      {intended && recommended && (
        <section className="panel">
          <h2 className="font-semibold">Tu precio frente al recomendado</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-muted"><th className="py-2 text-left font-medium">Concepto</th><th className="pl-3 text-right font-medium">Tu precio</th><th className="pl-3 text-right font-medium">Recomendado</th></tr></thead>
              <tbody>
                <tr className="border-b border-line"><th className="py-2 text-left font-normal">Precio</th><td className="text-right">{money(intended.price)}</td><td className="text-right">{money(recommended.price)}</td></tr>
                <tr className="border-b border-line"><th className="py-2 text-left font-normal">Ganancia por unidad</th><td className="text-right">{money(intended.profit)}</td><td className="text-right">{money(recommended.profit)}</td></tr>
                <tr><th className="py-2 text-left font-normal">Margen</th><td className="text-right">{formatPercent(intended.marginBps)}</td><td className="text-right">{formatPercent(recommended.marginBps)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm">
            <strong>Diferencia: {difference > 0 ? '+' : ''}{money(difference)}.</strong>{' '}
            {difference < 0 && `Subir al recomendado sumaría ${money(recommended.profit - intended.profit)} por unidad y alcanzaría el margen de tu estrategia.`}
            {difference > 0 && 'Tu precio deja más ganancia por unidad. Mantenerlo tiene sentido si las ventas responden; si el stock no rota, el recomendado es una alternativa.'}
            {difference === 0 && 'Tu precio coincide con el recomendado, no hace falta cambiarlo.'}
          </p>
        </section>
      )}

      <section className="panel">
        <h2 className="mb-3 font-semibold">Costos</h2>
        <dl className="grid grid-cols-2 gap-4">
          <Figure label="Costo real por unidad" value={money(costs.unitCost)} />
          <Figure label="Precio mínimo" value={minimumPrice === null ? 'No disponible' : money(minimumPrice)} note="Sin ganancia ni pérdida" />
          <Figure label="Costo total de adquisición" value={money(costs.acquisitionTotal)} note={`Incluye ${money(costs.timeCost)} de tu tiempo`} />
          <Figure label="Gastos compartidos por unidad" value={money(costs.sharedPerUnit)} />
        </dl>
        {active && (
          <p className="mt-4 text-sm text-muted">
            {(() => {
              const units = unitsToRecover(costs, active.price);
              if (units === null) return 'A este precio la inversión no se recupera.';
              if (units > input.quantity) return `Harían falta ${units} unidades para recuperar la inversión y compraste ${input.quantity}.`;
              return `La inversión se recupera al vender ${units} de ${input.quantity} unidades.`;
            })()}
          </p>
        )}
      </section>

      <Advice input={input} category={category} roundingStep={roundingStep} />
    </div>
  );
}

function Advice({ input, category, roundingStep }: Pick<Props, 'input' | 'category' | 'roundingStep'>) {
  const [remote, setRemote] = useState<string[] | null>(null);
  const [status, setStatus] = useState('');
  const context = { input, category, analysis: analyze(input, category, roundingStep) };
  const signature = JSON.stringify([input, category, roundingStep]);
  useEffect(() => { setRemote(null); setStatus(''); }, [signature]);

  const ask = async () => {
    setStatus('Consultando…');
    try {
      setRemote(await advisor.advise(context, AbortSignal.timeout(20_000)));
      setStatus('');
    } catch {
      setStatus('El asistente no respondió. Los cálculos no cambian y se muestran las reglas automáticas.');
    }
  };

  return (
    <section className="panel">
      <h2 className="font-semibold">{remote ? 'Sugerencias del asistente' : 'Sugerencias automáticas'}</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
        {(remote ?? ruleAdvice(context)).map((tip) => <li key={tip}>{tip}</li>)}
      </ul>
      {advisor.source === 'ai' && <button type="button" className="btn btn-secondary mt-4" onClick={() => void ask()}>Pedir análisis con IA</button>}
      {status && <p role="status" className="mt-2 text-sm text-muted">{status}</p>}
    </section>
  );
}
