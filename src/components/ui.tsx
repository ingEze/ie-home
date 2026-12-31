import { useId, type HTMLInputTypeAttribute, type ReactNode } from 'react'
import { signOut } from '../lib/cloud'
import Login from './Login'
import { AUTH_REQUIRED, NO_ACCESS } from './useStore'

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | undefined
  hint?: string
  suffix?: string
  text?: boolean
  placeholder?: string
  type?: HTMLInputTypeAttribute
}

export function Field({
  label,
  value,
  onChange,
  error,
  hint,
  suffix,
  text,
  placeholder,
  type,
}: FieldProps) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          className={`field ${suffix ? 'pr-10' : ''}`}
          type={type}
          value={value}
          placeholder={placeholder}
          inputMode={text ? 'text' : 'decimal'}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={note ? `${id}-note` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">
            {suffix}
          </span>
        )}
      </div>
      {note && (
        <p
          id={`${id}-note`}
          className={`mt-1 text-xs ${error ? 'text-danger' : 'text-muted'}`}
        >
          {note}
        </p>
      )}
    </div>
  )
}

export function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </div>
  )
}

const tones = {
  info: 'bg-brand-soft text-brand-dark',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof tones
  children: ReactNode
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-lg px-4 py-3 text-sm ${tones[tone]}`}
    >
      {children}
    </div>
  )
}

export function Figure({
  label,
  value,
  note,
  negative,
}: {
  label: string
  value: string
  note?: string
  negative?: boolean
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd
        className={`mt-0.5 text-xl font-bold wrap-break-word ${negative ? 'text-danger' : ''}`}
      >
        {value}
      </dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  )
}

export function Empty({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="panel py-12 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>
    </div>
  )
}

export function Loading({ error }: { error: string }) {
  if (error === AUTH_REQUIRED) return <Login />
  if (error === NO_ACCESS) {
    return (
      <div className="space-y-3">
        <Notice tone="danger">{error}</Notice>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void signOut()}
        >
          Cerrar sesión
        </button>
      </div>
    )
  }
  return error ? (
    <Notice tone="danger">{error}</Notice>
  ) : (
    <p className="text-muted">Cargando datos…</p>
  )
}
