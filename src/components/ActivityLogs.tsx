import { useEffect, useState } from 'react'
import { listActivityLogs } from '../lib/account'
import { Notice } from './ui'

export default function ActivityLogs() {
  const [logs, setLogs] = useState<
    Array<{
      id: string
      actor_name: string
      actor_email: string
      action: string
      entity_type: string
      entity_id: string
      description: string
      created_at: string
    }>
  >([])
  const [error, setError] = useState('')

  useEffect(() => {
    void listActivityLogs()
      .then(setLogs)
      .catch(() => setError('No se pudo cargar el historial.'))
  }, [])

  return (
    <section className="panel space-y-4">
      <div>
        <h2 className="font-semibold">Historial de movimientos</h2>
        <p className="mt-1 text-sm text-muted">
          Actividad visible solo para el dueño.
        </p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      {logs.length === 0 && !error && (
        <p className="text-sm text-muted">
          Todavía no hay movimientos registrados.
        </p>
      )}
      {logs.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {logs.map((log) => (
            <li
              key={log.id}
              className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:items-start"
            >
              <div className="min-w-0">
                <p className="font-medium wrap-break-word">
                  {log.actor_name || log.actor_email} · {log.description}
                </p>
                <p className="text-sm text-muted">
                  {log.entity_type} · {log.action}
                </p>
              </div>
              <time className="text-xs text-muted" dateTime={log.created_at}>
                {new Date(log.created_at).toLocaleString('es-AR')}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
