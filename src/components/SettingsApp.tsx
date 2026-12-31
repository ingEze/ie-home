import { useState, type ChangeEvent } from 'react'
import { isCloud, signOut } from '../lib/cloud'
import { mergeData } from '../lib/merge'
import { centsToInput, formatMoney, toInputText } from '../lib/money'
import { STRATEGIES } from '../lib/pricing'
import { parseAppData, STORAGE_KEY } from '../lib/storage'
import type {
  AppData,
  Category,
  Currency,
  PaymentMethod,
  Sale,
} from '../lib/types'
import { readNumber } from '../lib/validation'
import Team from './Team'
import ActivityLogs from './ActivityLogs'
import { useStore } from './useStore'
import { Field, Loading, Notice, Select } from './ui'

type Update = ReturnType<typeof useStore>['update']

export default function SettingsApp() {
  const { data, error, update } = useStore()
  const [version, setVersion] = useState(0)
  const [marginsOpen, setMarginsOpen] = useState(() => {
    try {
      return localStorage.getItem('ie-home:margins-open') !== 'false'
    } catch {
      return true
    }
  })
  if (!data) return <Loading error={error} />
  return (
    <div className="space-y-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <General key={`g${version}`} data={data} update={update} />
      <CategoryManager data={data} update={update} />
      <details
        className="panel group"
        open={marginsOpen}
        onToggle={(event) => {
          const open = event.currentTarget.open
          setMarginsOpen(open)
          try {
            localStorage.setItem('ie-home:margins-open', String(open))
          } catch {}
        }}
      >
        <summary className="cursor-pointer list-none font-semibold">
          <span className="inline-flex min-h-11 w-full items-center justify-between gap-3">
            Márgenes por categoría
            <span className="text-muted transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
          </span>
        </summary>
        <p className="mt-1 mb-4 max-w-2xl text-sm text-muted">
          Margen neto sobre el precio de venta. Los valores iniciales son
          parámetros de ejemplo para ajustar a tu negocio, no datos de mercado.
        </p>
        <div className="space-y-6">
          {data.settings.categories.map((category) => (
            <CategoryEditor
              key={`${category.id}-${version}`}
              category={category}
              data={data}
              update={update}
            />
          ))}
        </div>
      </details>
      {isCloud && <Team />}
      {isCloud && <ActivityLogs />}
      {isCloud && (
        <Account
          data={data}
          update={update}
          onImported={() => setVersion((value) => value + 1)}
        />
      )}
      <Backup
        data={data}
        update={update}
        onImported={() => setVersion((value) => value + 1)}
      />
    </div>
  )
}

function CategoryManager({ data, update }: { data: AppData; update: Update }) {
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const normalized = name.trim()
  const duplicate = data.settings.categories.some(
    (category) => category.name.toLowerCase() === normalized.toLowerCase()
  )

  const add = async () => {
    setMessage('')
    setError('')
    if (!normalized) {
      setError('Escribir un nombre')
      return
    }
    if (duplicate) {
      setError('Esa categoría ya existe')
      return
    }
    const template = data.settings.categories[0]
    if (!template) return
    const saved = await update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        categories: [
          ...previous.settings.categories,
          { ...template, id: crypto.randomUUID(), name: normalized },
        ],
      },
    }))
    if (saved) {
      setName('')
      setMessage('Categoría agregada.')
    }
  }

  return (
    <section className="panel space-y-4">
      <div>
        <h2 className="font-semibold">Categorías</h2>
        <p className="mt-1 text-sm text-muted">
          Creá categorías nuevas y administralas desde esta sección.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <Field
            label="Nombre de la categoría"
            text
            value={name}
            onChange={(value) => {
              setName(value.slice(0, 40))
              setError('')
              setMessage('')
            }}
            error={error}
            placeholder="Ej.: Jardín"
          />
        </div>
        <button
          type="button"
          className="btn btn-primary sm:mt-7"
          disabled={!normalized || duplicate}
          onClick={() => void add()}
        >
          Agregar categoría
        </button>
      </div>
      {message && <Notice>{message}</Notice>}
    </section>
  )
}

function General({ data, update }: { data: AppData; update: Update }) {
  const { settings } = data
  const [currency, setCurrency] = useState<Currency>(settings.currency)
  const [step, setStep] = useState(toInputText(settings.roundingStep / 100))
  const [reinvest, setReinvest] = useState(
    toInputText(settings.reinvestBps / 100)
  )
  const [packaging, setPackaging] = useState(
    toInputText(settings.packagingBps / 100)
  )
  const [partnerShare, setPartnerShare] = useState(
    toInputText(settings.partnerShareBps / 100)
  )
  const [partners, setPartners] = useState(String(settings.partners))
  const [message, setMessage] = useState('')
  const stepRead = readNumber(step, 1000, true)
  const reinvestRead = readNumber(reinvest, 100, true)
  const packagingRead = readNumber(packaging, 100, true)
  const partnerShareRead = readNumber(partnerShare, 100, true)
  const partnersRead = readNumber(partners, 20, true)
  const stepError =
    stepRead.error ??
    (stepRead.value >= 0.01 ? undefined : 'Debe ser al menos 0,01')
  const partnersError =
    partnersRead.error ??
    (Number.isInteger(partnersRead.value) && partnersRead.value >= 1
      ? undefined
      : 'Entre 1 y 20')
  const totalAllocation =
    reinvestRead.value + packagingRead.value + partnerShareRead.value
  const allocationError =
    totalAllocation > 100
      ? `La combinación supera el 100 %. Total actual: ${toInputText(totalAllocation)} %.`
      : undefined
  const invalid = Boolean(
    stepError ||
    reinvestRead.error ||
    packagingRead.error ||
    partnerShareRead.error ||
    partnersError ||
    allocationError
  )

  const save = async () => {
    const saved = await update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        currency,
        roundingStep: Math.round(stepRead.value * 100),
        reinvestBps: Math.round(reinvestRead.value * 100),
        packagingBps: Math.round(packagingRead.value * 100),
        partnerShareBps: Math.round(partnerShareRead.value * 100),
        partners: partnersRead.value,
      },
    }))
    if (saved) setMessage('Ajustes guardados.')
  }

  return (
    <section className="panel space-y-4">
      <h2 className="font-semibold">Negocio</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Select
          label="Moneda"
          value={currency}
          onChange={(value) => setCurrency(value as Currency)}
        >
          <option value="ARS">Peso argentino</option>
          <option value="USD">Dólar estadounidense</option>
        </Select>
        <Field
          label="Múltiplo de redondeo"
          value={step}
          onChange={setStep}
          error={stepError}
          suffix={currency === 'ARS' ? '$' : 'US$'}
          hint="Precio final redondeado a este valor."
        />
        <Field
          label="Reinversión"
          value={reinvest}
          onChange={setReinvest}
          error={reinvestRead.error}
          suffix="%"
          hint="Porcentaje destinado a reinversión."
        />
        <Field
          label="Embalaje"
          value={packaging}
          onChange={setPackaging}
          error={packagingRead.error}
          suffix="%"
          hint="Porcentaje destinado a embalaje."
        />
        <Field
          label="Total para socios"
          value={partnerShare}
          onChange={setPartnerShare}
          error={partnerShareRead.error}
          suffix="%"
          hint={
            partnersRead.error
              ? ''
              : `Se reparte entre ${partnersRead.value} socio${partnersRead.value === 1 ? '' : 's'}; ${toInputText(partnersRead.value ? partnerShareRead.value / partnersRead.value : 0)} % por socio.`
          }
        />
        <Field
          label="Cantidad de socios"
          value={partners}
          onChange={setPartners}
          error={partnersError}
        />
      </div>
      {allocationError && <Notice tone="danger">{allocationError}</Notice>}
      {!allocationError && (
        <p className="text-sm text-muted">
          La reinversión, el embalaje y el total para socios suman{' '}
          {toInputText(totalAllocation)} %.
        </p>
      )}
      <p className="text-sm text-muted">
        La moneda cambia cómo se muestran los importes. No convierte los valores
        cargados.
      </p>
      <button
        type="button"
        className="btn btn-primary"
        disabled={invalid}
        onClick={() => void save()}
      >
        Guardar ajustes
      </button>
      {message && <Notice>{message}</Notice>}
    </section>
  )
}

function CategoryEditor({
  category,
  data,
  update,
}: {
  category: Category
  data: AppData
  update: Update
}) {
  const percent = (bps: number) => toInputText(bps / 100)
  const [name, setName] = useState(category.name)
  const [values, setValues] = useState({
    fast: percent(category.margins.fast),
    balanced: percent(category.margins.balanced),
    premium: percent(category.margins.premium),
    minimum: percent(category.minMarginBps),
  })
  const [message, setMessage] = useState('')
  const read = {
    fast: readNumber(values.fast, 90, true),
    balanced: readNumber(values.balanced, 90, true),
    premium: readNumber(values.premium, 90, true),
    minimum: readNumber(values.minimum, 90, true),
  }
  const duplicate = data.settings.categories.some(
    (item) =>
      item.id !== category.id &&
      item.name.toLowerCase() === name.trim().toLowerCase()
  )
  const ordered =
    read.fast.value <= read.balanced.value &&
    read.balanced.value <= read.premium.value
  const invalid =
    !name.trim() || duplicate || Object.values(read).some((item) => item.error)
  const used = data.products.some((item) => item.categoryId === category.id)
  const last = data.settings.categories.length === 1
  const bps = (value: number) => Math.round(value * 100)
  const field = (key: keyof typeof values, label: string) => (
    <Field
      label={label}
      suffix="%"
      value={values[key]}
      error={read[key].error}
      onChange={(value) => {
        setMessage('')
        setValues({ ...values, [key]: value })
      }}
    />
  )

  const save = async () => {
    const next: Category = {
      id: category.id,
      name: name.trim(),
      margins: {
        fast: bps(read.fast.value),
        balanced: bps(read.balanced.value),
        premium: bps(read.premium.value),
      },
      minMarginBps: bps(read.minimum.value),
    }
    const saved = await update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        categories: previous.settings.categories.map((item) =>
          item.id === next.id ? next : item
        ),
      },
    }))
    if (saved) setMessage('Categoría guardada.')
  }

  const remove = () =>
    update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        categories: previous.settings.categories.filter(
          (item) => item.id !== category.id
        ),
      },
    }))

  return (
    <div className="space-y-3 border-t border-line pt-4 first:border-0 first:pt-0">
      <Field
        label="Nombre de la categoría"
        text
        value={name}
        onChange={(value) => {
          setMessage('')
          setName(value.slice(0, 40))
        }}
        error={
          duplicate
            ? 'Ya existe otra categoría con ese nombre'
            : name.trim()
              ? undefined
              : 'Completar el nombre'
        }
      />
      {category.updatedBy && (
        <p className="text-xs text-muted">
          Última modificación: {category.updatedBy}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {field('fast', STRATEGIES[0]!.label)}
        {field('balanced', STRATEGIES[1]!.label)}
        {field('premium', STRATEGIES[2]!.label)}
        {field('minimum', 'Mínimo en promos')}
      </div>
      {!ordered && !invalid && (
        <Notice tone="warn">
          Lo habitual es que Venta rápida sea menor que Equilibrado, y este
          menor que Mayor rentabilidad.
        </Notice>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={invalid}
          onClick={() => void save()}
        >
          Guardar categoría
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={used || last}
          onClick={() => void remove()}
        >
          Eliminar
        </button>
        {used && (
          <span className="text-xs text-muted">
            En uso por productos guardados
          </span>
        )}
        {message && (
          <span role="status" className="text-sm text-brand">
            {message}
          </span>
        )}
      </div>
    </div>
  )
}

type SaleDraft = {
  id: string | null
  date: string
  description: string
  amount: string
  invested: string
  recovered: string
  paymentMethod: PaymentMethod
  pendingPayment: boolean
  customerName: string
  customerPhone: string
}

const emptySaleDraft = (): SaleDraft => ({
  id: null,
  date: new Date().toISOString().slice(0, 10),
  description: '',
  amount: '',
  invested: '',
  recovered: '',
  paymentMethod: 'cash',
  pendingPayment: false,
  customerName: '',
  customerPhone: '',
})

export function Sales({ data, update }: { data: AppData; update: Update }) {
  const [draft, setDraft] = useState<SaleDraft>(emptySaleDraft)
  const [editing, setEditing] = useState(false)
  const [pendingDelete, setPendingDelete] = useState('')
  const [message, setMessage] = useState('')
  const amount = readNumber(draft.amount, 100_000_000, true)
  const invested = readNumber(draft.invested, 100_000_000, true)
  const recovered = readNumber(draft.recovered, 100_000_000, true)
  const valid = Boolean(
    draft.date &&
    !amount.error &&
    !invested.error &&
    !recovered.error &&
    (!draft.pendingPayment ||
      (draft.customerName.trim() && draft.customerPhone.trim()))
  )
  const money = (cents: number) => formatMoney(cents, data.settings.currency)
  const totalSold = data.sales.reduce((sum, sale) => sum + sale.amountCents, 0)
  const totalInvested = data.sales.reduce(
    (sum, sale) => sum + sale.investedCents,
    0
  )
  const totalRecovered = data.sales.reduce(
    (sum, sale) => sum + sale.recoveredCents,
    0
  )
  const balance = totalSold - totalInvested

  const reset = () => {
    setDraft(emptySaleDraft())
    setEditing(false)
    setMessage('')
  }

  const save = async () => {
    if (!valid) return
    const sale: Sale = {
      id: draft.id ?? crypto.randomUUID(),
      date: draft.date,
      description: draft.description.trim().slice(0, 120),
      amountCents: Math.round(amount.value * 100),
      investedCents: Math.round(invested.value * 100),
      recoveredCents: Math.round(recovered.value * 100),
      paymentMethod: draft.paymentMethod,
      pendingPayment: draft.pendingPayment,
      customerName: draft.pendingPayment
        ? draft.customerName.trim().slice(0, 80)
        : '',
      customerPhone: draft.pendingPayment
        ? draft.customerPhone.trim().slice(0, 40)
        : '',
    }
    const saved = await update((previous) => ({
      ...previous,
      sales: editing
        ? previous.sales.map((item) => (item.id === sale.id ? sale : item))
        : [sale, ...previous.sales],
    }))
    if (saved) {
      reset()
      setMessage(editing ? 'Venta actualizada.' : 'Venta registrada.')
    }
  }

  const edit = (sale: Sale) => {
    setDraft({
      id: sale.id,
      date: sale.date,
      description: sale.description,
      amount: centsToInput(sale.amountCents),
      invested: centsToInput(sale.investedCents),
      recovered: centsToInput(sale.recoveredCents),
      paymentMethod: sale.paymentMethod,
      pendingPayment: sale.pendingPayment,
      customerName: sale.customerName,
      customerPhone: sale.customerPhone,
    })
    setEditing(true)
    setMessage('')
  }

  const remove = async (id: string) => {
    const saved = await update((previous) => ({
      ...previous,
      sales: previous.sales.filter((sale) => sale.id !== id),
    }))
    if (saved) {
      setPendingDelete('')
      setMessage('Venta eliminada.')
      if (draft.id === id) reset()
    }
  }

  return (
    <section className="panel space-y-5">
      <div>
        <h2 className="font-semibold">Ventas y recuperación</h2>
        <p className="mt-1 text-sm text-muted">
          Registrá lo vendido, lo invertido y lo recuperado. Podés corregir cada
          movimiento más tarde.
        </p>
      </div>

      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total vendido', money(totalSold)],
          ['Total invertido', money(totalInvested)],
          ['Total recuperado', money(totalRecovered)],
          ['Balance', money(balance)],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-xl font-bold wrap-break-word">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field
          label="Fecha"
          type="date"
          value={draft.date}
          onChange={(value) => setDraft({ ...draft, date: value })}
        />
        <Field
          label="Descripción"
          text
          value={draft.description}
          onChange={(value) => setDraft({ ...draft, description: value })}
          placeholder="Ej.: Venta del lote"
        />
        <Field
          label="Monto vendido"
          value={draft.amount}
          onChange={(value) => setDraft({ ...draft, amount: value })}
          error={draft.amount ? amount.error : undefined}
          suffix={data.settings.currency}
        />
        <Field
          label="Monto invertido"
          value={draft.invested}
          onChange={(value) => setDraft({ ...draft, invested: value })}
          error={draft.invested ? invested.error : undefined}
          suffix={data.settings.currency}
        />
        <Field
          label="Monto recuperado"
          value={draft.recovered}
          onChange={(value) => setDraft({ ...draft, recovered: value })}
          error={draft.recovered ? recovered.error : undefined}
          suffix={data.settings.currency}
        />
        <Select
          label="Forma de cobro"
          value={draft.paymentMethod}
          onChange={(value) =>
            setDraft({ ...draft, paymentMethod: value as PaymentMethod })
          }
        >
          <option value="cash">Efectivo</option>
          <option value="transfer">Transferencia</option>
        </Select>
        <label className="flex min-h-11 items-center gap-3 sm:col-span-2 xl:col-span-3">
          <input
            type="checkbox"
            className="size-5"
            checked={draft.pendingPayment}
            onChange={(event) =>
              setDraft({
                ...draft,
                pendingPayment: event.target.checked,
                customerName: event.target.checked ? draft.customerName : '',
                customerPhone: event.target.checked ? draft.customerPhone : '',
              })
            }
          />
          <span className="font-medium">Pago pendiente (fiado)</span>
        </label>
        {draft.pendingPayment && (
          <>
            <Field
              label="Nombre de la persona"
              text
              value={draft.customerName}
              onChange={(value) => setDraft({ ...draft, customerName: value })}
              placeholder="Nombre y apellido"
            />
            <Field
              label="Número de teléfono"
              text
              type="tel"
              value={draft.customerPhone}
              onChange={(value) => setDraft({ ...draft, customerPhone: value })}
              placeholder="Ej.: 11 1234-5678"
            />
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!valid}
          onClick={() => void save()}
        >
          {editing ? 'Guardar cambios' : 'Registrar venta'}
        </button>
        {editing && (
          <button type="button" className="btn btn-secondary" onClick={reset}>
            Cancelar edición
          </button>
        )}
      </div>
      {message && <Notice>{message}</Notice>}

      {data.sales.length > 0 && (
        <div className="overflow-x-auto">
          <ul className="divide-y divide-line border-t border-line">
            {[...data.sales]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((sale) => (
                <li
                  key={sale.id}
                  className="grid min-w-0 gap-3 py-4 md:grid-cols-[1fr_1fr_auto] md:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-semibold wrap-break-word">
                      {sale.description || 'Venta sin descripción'}
                    </p>
                    <p className="text-sm text-muted">
                      {new Date(`${sale.date}T12:00:00`).toLocaleDateString(
                        'es-AR'
                      )}{' '}
                      ·{' '}
                      {sale.paymentMethod === 'cash'
                        ? 'Efectivo'
                        : 'Transferencia'}
                      {sale.pendingPayment && ' · Pago pendiente'}
                    </p>
                    {sale.updatedBy && (
                      <p className="text-xs text-muted">
                        Última modificación: {sale.updatedBy}
                      </p>
                    )}
                    {sale.pendingPayment && (
                      <p className="text-sm text-warn">
                        {sale.customerName} · {sale.customerPhone}
                      </p>
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-muted">Vendido</dt>
                      <dd className="font-semibold wrap-break-word">
                        {money(sale.amountCents)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Invertido</dt>
                      <dd className="font-semibold wrap-break-word">
                        {money(sale.investedCents)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Recuperado</dt>
                      <dd className="font-semibold wrap-break-word">
                        {money(sale.recoveredCents)}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-secondary flex-1 md:flex-none"
                      onClick={() => edit(sale)}
                    >
                      Editar
                    </button>
                    {pendingDelete === sale.id ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger flex-1 md:flex-none"
                          onClick={() => void remove(sale.id)}
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary flex-1 md:flex-none"
                          onClick={() => setPendingDelete('')}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger flex-1 md:flex-none"
                        onClick={() => setPendingDelete(sale.id)}
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Backup({
  data,
  update,
  onImported,
}: {
  data: AppData
  update: Update
  onImported: () => void
}) {
  const [pending, setPending] = useState<AppData | null>(null)
  const [message, setMessage] = useState('')
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `ie-home-respaldo-${new Date().toLocaleDateString('en-CA')}.json`
    link.click()
    URL.revokeObjectURL(url)
  }
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      setPending(parseAppData(await file.text()))
      setMessage('')
    } catch {
      setPending(null)
      setMessage('El archivo no es un respaldo válido de IE Home.')
    }
  }
  const restore = async () => {
    if (pending && (await update(() => pending))) {
      setPending(null)
      setMessage('Respaldo restaurado.')
      onImported()
    }
  }
  return (
    <section className="panel space-y-3">
      <h2 className="font-semibold">Copia de seguridad</h2>
      <p className="max-w-2xl text-sm text-muted">
        {isCloud
          ? 'Los datos se guardan en Supabase. El plan gratis no hace copias automáticas: descargá una con frecuencia.'
          : 'Los datos se guardan solo en este navegador. Descargá una copia con frecuencia y antes de borrar el historial.'}
      </p>
      <button type="button" className="btn btn-secondary" onClick={download}>
        Descargar respaldo
      </button>
      <label className="label pt-2">
        Restaurar desde un archivo
        <input
          type="file"
          accept="application/json,.json"
          className="mt-1.5 block w-full text-sm"
          onChange={(event) => void choose(event)}
        />
      </label>
      {pending && (
        <Notice tone="warn">
          <p>
            El respaldo tiene {pending.products.length} productos y reemplazará
            todos los datos actuales.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void restore()}
            >
              Reemplazar datos
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setPending(null)}
            >
              Cancelar
            </button>
          </div>
        </Notice>
      )}
      {message && <Notice>{message}</Notice>}
    </section>
  )
}

function readLocal(): AppData | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? parseAppData(stored) : null
  } catch {
    return null
  }
}

function Account({
  data,
  update,
  onImported,
}: {
  data: AppData
  update: Update
  onImported: () => void
}) {
  const [message, setMessage] = useState('')
  const local = readLocal()
  const ids = new Set(data.products.map((item) => item.id))
  const missing =
    local?.products.filter((item) => !ids.has(item.id)).length ?? 0
  const upload = async () => {
    if (local && (await update((previous) => mergeData(previous, local)))) {
      setMessage('Datos subidos.')
      onImported()
    }
  }
  return (
    <section className="panel space-y-3">
      <h2 className="font-semibold">Cuenta</h2>
      {missing > 0 && (
        <>
          <p className="text-sm text-muted">
            Productos de este navegador que todavía no están en Supabase:{' '}
            {missing}.
          </p>
          <button
            type="button"
            className="btn btn-primary mr-2"
            onClick={() => void upload()}
          >
            Subir a Supabase
          </button>
        </>
      )}
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => void signOut()}
      >
        Cerrar sesión
      </button>
      {message && <Notice>{message}</Notice>}
    </section>
  )
}
