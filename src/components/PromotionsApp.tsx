import { useState } from 'react'
import { referencePrice } from '../lib/dashboard'
import { formatMoney, formatPercent } from '../lib/money'
import {
  discountedPrice,
  evaluateOffer,
  type OfferResult,
  type SaleLine,
} from '../lib/promotions'
import type { Product, Settings } from '../lib/types'
import { LIMITS, readNumber } from '../lib/validation'
import { useStore } from './useStore'
import { Empty, Field, Figure, Loading, Notice, Select } from './ui'

type Mode = 'pack' | 'discount' | 'wholesale' | 'combo'

const MODES: { id: Mode; label: string }[] = [
  { id: 'pack', label: 'Pack por cantidad' },
  { id: 'discount', label: 'Descuento' },
  { id: 'wholesale', label: 'Mayorista' },
  { id: 'combo', label: 'Combo' },
]

const nameOf = (product: Product) => product.name || 'Sin nombre'

export default function PromotionsApp() {
  const { data, error } = useStore()
  const [mode, setMode] = useState<Mode>('pack')
  if (!data) return <Loading error={error} />
  const priced = data.products.flatMap((product) => {
    const listPrice = referencePrice(product, data.settings)
    return listPrice === null ? [] : [{ product, listPrice }]
  })
  if (priced.length === 0) {
    return (
      <Empty title="Primero guardá un producto">
        <p>
          Las promociones se calculan con el costo y el precio de tus productos
          guardados.
        </p>
        <a className="btn btn-primary mt-5" href="/">
          Calcular un producto
        </a>
      </Empty>
    )
  }
  return (
    <div className="space-y-4">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Tipo de promoción"
      >
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={mode === item.id}
            onClick={() => setMode(item.id)}
            className="btn btn-secondary aria-pressed:border-brand aria-pressed:bg-brand-soft"
          >
            {item.label}
          </button>
        ))}
      </div>
      {mode === 'combo' ? (
        <Combo priced={priced} settings={data.settings} />
      ) : (
        <Single
          key={mode}
          mode={mode}
          priced={priced}
          settings={data.settings}
        />
      )}
    </div>
  )
}

type Priced = { product: Product; listPrice: number }

function Offer({
  title,
  result,
  settings,
}: {
  title: string
  result: OfferResult
  settings: Settings
}) {
  const money = (cents: number) => formatMoney(cents, settings.currency)
  return (
    <section className="panel">
      <h2 className="font-semibold">{title}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Figure
          label="Cobrás en total"
          value={money(result.price)}
          note={`${money(Math.round(result.price / result.units))} por unidad`}
        />
        <Figure
          label="Ahorro del cliente"
          value={money(result.listTotal - result.price)}
          note={formatPercent(result.discountBps)}
        />
        <Figure
          label="Ganancia neta"
          value={money(result.profit)}
          negative={result.profit < 0}
        />
        <Figure
          label="Margen"
          value={formatPercent(result.marginBps)}
          negative={result.profit < 0}
        />
      </dl>
      <div className="mt-4">
        {result.health === 'loss' && (
          <Notice tone="danger">
            Esta promoción produce pérdidas: faltan {money(-result.profit)} para
            cubrir costos y comisiones.
          </Notice>
        )}
        {result.health === 'low' && (
          <Notice tone="warn">
            El margen queda por debajo del mínimo configurado de{' '}
            {formatPercent(result.minMarginBps)}.
          </Notice>
        )}
        {result.health === 'ok' && (
          <Notice>
            La promoción respeta el margen mínimo de{' '}
            {formatPercent(result.minMarginBps)}.
          </Notice>
        )}
      </div>
    </section>
  )
}

function Single({
  mode,
  priced,
  settings,
}: {
  mode: Exclude<Mode, 'combo'>
  priced: Priced[]
  settings: Settings
}) {
  const [id, setId] = useState(priced[0]!.product.id)
  const [units, setUnits] = useState(
    mode === 'wholesale' ? '10' : mode === 'pack' ? '2' : '1'
  )
  const [amount, setAmount] = useState('')
  const chosen = priced.find((item) => item.product.id === id) ?? priced[0]!
  const count = readNumber(units, LIMITS.quantity, true)
  const value = readNumber(
    amount,
    mode === 'discount' ? 100 : LIMITS.money,
    true
  )
  const unitsError =
    count.error ??
    (Number.isInteger(count.value) && count.value >= 1
      ? undefined
      : 'Ingresar una cantidad entera desde 1')
  const ready = !unitsError && !value.error
  const listTotal = chosen.listPrice * count.value
  const price =
    mode === 'discount'
      ? discountedPrice(listTotal, Math.round(value.value * 100))
      : mode === 'wholesale'
        ? Math.round(value.value * 100) * count.value
        : Math.round(value.value * 100)
  const labels = {
    pack: ['Unidades del pack', 'Precio total del pack'],
    discount: ['Unidades', 'Descuento'],
    wholesale: ['Cantidad mínima del pedido', 'Precio mayorista por unidad'],
  }[mode]

  return (
    <>
      <div className="panel space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <Select label="Producto" value={chosen.product.id} onChange={setId}>
            {priced.map((item) => (
              <option key={item.product.id} value={item.product.id}>
                {nameOf(item.product)}
              </option>
            ))}
          </Select>
          <Field
            label={labels[0]!}
            value={units}
            onChange={setUnits}
            error={unitsError}
            suffix="u."
          />
          <Field
            label={labels[1]!}
            value={amount}
            onChange={setAmount}
            error={amount ? value.error : undefined}
            suffix={mode === 'discount' ? '%' : '$'}
          />
        </div>
        {mode === 'pack' && (
          <div className="flex gap-2">
            {['2', '3'].map((item) => (
              <button
                key={item}
                type="button"
                className="btn btn-secondary"
                onClick={() => setUnits(item)}
              >
                {item} unidades
              </button>
            ))}
          </div>
        )}
        <p className="text-sm text-muted">
          Precio individual: {formatMoney(chosen.listPrice, settings.currency)}.
          Cada promoción se calcula como una sola venta.
          {mode === 'wholesale' &&
            ' El resultado corresponde al pedido mínimo.'}
        </p>
        {count.value > chosen.product.quantity && (
          <Notice tone="warn">
            El pedido supera las {chosen.product.quantity} unidades del lote
            cargado.
          </Notice>
        )}
      </div>
      {ready && (
        <Offer
          title="Resultado"
          settings={settings}
          result={evaluateOffer(
            [{ ...chosen, units: count.value }],
            price,
            settings.categories
          )}
        />
      )}
    </>
  )
}

function Combo({ priced, settings }: { priced: Priced[]; settings: Settings }) {
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [amount, setAmount] = useState('')
  const invalid: string[] = []
  const lines: SaleLine[] = priced.flatMap((item) => {
    const { value, error } = readNumber(
      quantities[item.product.id] ?? '',
      LIMITS.quantity
    )
    if (error || !Number.isInteger(value)) invalid.push(item.product.id)
    return !error && Number.isInteger(value) && value > 0
      ? [{ ...item, units: value }]
      : []
  })
  const total = readNumber(amount, LIMITS.money, true)
  const listTotal = lines.reduce(
    (sum, line) => sum + line.listPrice * line.units,
    0
  )

  if (priced.length < 2) {
    return (
      <Notice tone="warn">
        Para armar un combo hacen falta al menos dos productos guardados.
      </Notice>
    )
  }
  return (
    <>
      <div className="panel space-y-4">
        <h2 className="font-semibold">Unidades de cada producto</h2>
        <ul className="divide-y divide-line">
          {priced.map((item) => (
            <li
              key={item.product.id}
              className="grid grid-cols-[1fr_6rem] items-center gap-3 py-2"
            >
              <span className="min-w-0 wrap-break-word">
                {nameOf(item.product)}
                <span className="block text-sm text-muted">
                  {formatMoney(item.listPrice, settings.currency)}
                </span>
              </span>
              <input
                className="field"
                inputMode="numeric"
                placeholder="0"
                aria-label={`Unidades de ${nameOf(item.product)}`}
                aria-invalid={invalid.includes(item.product.id)}
                value={quantities[item.product.id] ?? ''}
                onChange={(event) =>
                  setQuantities({
                    ...quantities,
                    [item.product.id]: event.target.value,
                  })
                }
              />
            </li>
          ))}
        </ul>
        <Field
          label="Precio total del combo"
          value={amount}
          onChange={setAmount}
          suffix="$"
          error={amount ? total.error : undefined}
          hint={`Precios por separado: ${formatMoney(listTotal, settings.currency)}`}
        />
        <p className="text-sm text-muted">
          Si las comisiones difieren entre productos, se usa la más alta.
        </p>
      </div>
      {lines.length < 2 && (
        <p className="text-muted">Elegí al menos dos productos distintos.</p>
      )}
      {lines.length >= 2 && !total.error && (
        <Offer
          title="Resultado del combo"
          settings={settings}
          result={evaluateOffer(
            lines,
            Math.round(total.value * 100),
            settings.categories
          )}
        />
      )}
    </>
  )
}
