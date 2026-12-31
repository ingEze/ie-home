import { formatMoney } from '../lib/money'
import type { Sale } from '../lib/types'
import { useStore } from './useStore'
import { Loading, Notice } from './ui'

const COLORS = ['#1d5947', '#82b6a1', '#c48a2c', '#8b9994', '#a3261e']

export default function StatisticsApp() {
  const { data, error } = useStore()
  if (!data) return <Loading error={error} />

  const money = (cents: number) => formatMoney(cents, data.settings.currency)
  const sales = [...data.sales].sort((a, b) => a.date.localeCompare(b.date))
  const totalSold = sales.reduce((sum, sale) => sum + sale.amountCents, 0)
  const totalInvested = sales.reduce((sum, sale) => sum + sale.investedCents, 0)
  const totalRecovered = sales.reduce(
    (sum, sale) => sum + sale.recoveredCents,
    0
  )
  const outstanding = Math.max(0, totalInvested - totalRecovered)
  const cash = sales
    .filter((sale) => sale.paymentMethod === 'cash')
    .reduce((sum, sale) => sum + sale.amountCents, 0)
  const transfer = totalSold - cash
  const pending = sales
    .filter((sale) => sale.pendingPayment)
    .reduce((sum, sale) => sum + sale.amountCents, 0)
  const pendingCount = sales.filter((sale) => sale.pendingPayment).length
  const maximum = Math.max(1, ...sales.map((sale) => sale.amountCents))
  const months = groupByMonth(sales)
  const monthMaximum = Math.max(1, ...months.map((month) => month.amount))

  return (
    <div className="space-y-4">
      {sales.length === 0 && (
        <Notice>Registrá ventas para comenzar a ver estadísticas.</Notice>
      )}
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Ventas totales', money(totalSold)],
          ['Invertido', money(totalInvested)],
          ['Recuperado', money(totalRecovered)],
          ['Capital pendiente', money(outstanding)],
          ['Pago pendiente', money(pending)],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-5">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold wrap-break-word">{value}</dd>
          </div>
        ))}
      </dl>
      {pendingCount > 0 && (
        <Notice tone="warn">
          {pendingCount} venta{pendingCount === 1 ? '' : 's'} pendiente
          {pendingCount === 1 ? '' : 's'} de pago por {money(pending)}.
        </Notice>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel min-w-0">
          <h2 className="font-semibold">Ventas por mes</h2>
          {months.length === 0 ? (
            <p className="mt-5 text-sm text-muted">
              Todavía no hay datos mensuales.
            </p>
          ) : (
            <div
              className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(2.5rem,1fr))] items-end gap-3"
              aria-label="Gráfico de ventas por mes"
            >
              {months.map((month) => (
                <div
                  key={month.key}
                  className="flex min-w-0 flex-col items-center gap-2"
                >
                  <span className="text-xs text-muted">
                    {money(month.amount)}
                  </span>
                  <div className="flex h-40 w-full items-end">
                    <div
                      className="w-full rounded-t-md bg-brand transition-[height]"
                      style={{
                        height: `${Math.max(4, (month.amount / monthMaximum) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs text-muted">{month.label}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel min-w-0">
          <h2 className="font-semibold">Forma de cobro</h2>
          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <div
              className="size-40 shrink-0 rounded-full"
              style={{
                background:
                  totalSold === 0
                    ? '#d8dfdc'
                    : `conic-gradient(#1d5947 0 ${totalSold ? (cash / totalSold) * 100 : 0}%, #82b6a1 ${totalSold ? (cash / totalSold) * 100 : 0}% 100%)`,
              }}
              role="img"
              aria-label={`Efectivo ${money(cash)}, transferencia ${money(transfer)}`}
            />
            <ul className="w-full space-y-3 text-sm">
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-sm bg-brand" />
                <span className="flex-1">Efectivo</span>
                <strong>{money(cash)}</strong>
              </li>
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-sm bg-share" />
                <span className="flex-1">Transferencia</span>
                <strong>{money(transfer)}</strong>
              </li>
            </ul>
          </div>
        </section>
      </div>

      <section className="panel">
        <h2 className="font-semibold">Evolución de ventas</h2>
        {sales.length === 0 ? (
          <p className="mt-5 text-sm text-muted">
            Sin movimientos para graficar.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <div className="grid h-52 min-w-136 grid-cols-[repeat(auto-fit,minmax(2.5rem,1fr))] items-end gap-2">
              {sales.map((sale, index) => (
                <div
                  key={sale.id}
                  className="group flex h-full min-w-0 flex-col justify-end gap-2"
                >
                  <span className="truncate text-[10px] text-muted opacity-0 transition-opacity group-hover:opacity-100">
                    {money(sale.amountCents)}
                  </span>
                  <div
                    className="w-full rounded-t-md"
                    style={{
                      height: `${Math.max(4, (sale.amountCents / maximum) * 100)}%`,
                      background: COLORS[index % COLORS.length],
                    }}
                    title={`${sale.description || 'Venta'}: ${money(sale.amountCents)}`}
                  />
                  <span className="truncate text-[10px] text-muted">
                    {sale.date.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function groupByMonth(sales: Sale[]) {
  const result = new Map<
    string,
    { key: string; label: string; amount: number }
  >()
  for (const sale of sales) {
    const key = sale.date.slice(0, 7)
    const current = result.get(key)
    if (current) current.amount += sale.amountCents
    else
      result.set(key, {
        key,
        label: new Date(`${key}-01T12:00:00`).toLocaleDateString('es-AR', {
          month: 'short',
        }),
        amount: sale.amountCents,
      })
  }
  return [...result.values()]
}
