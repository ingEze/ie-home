import { useCallback, useEffect, useRef, useState } from 'react';
import { isCloud } from '../lib/cloud';
import { currentActor } from '../lib/account';
import { AuthRequired, Conflict, NotAllowed } from '../lib/errors';
import { repository } from '../lib/repository';
import { STORAGE_KEY } from '../lib/storage';
import type { AppData } from '../lib/types';

export const AUTH_REQUIRED = 'auth-required';
export const NO_ACCESS = 'Esta cuenta no tiene acceso. Si sos el dueño, ejecutar ie_set_owner en Supabase.';

function loadMessage(error: unknown): string {
  if (error instanceof AuthRequired) return AUTH_REQUIRED;
  if (error instanceof NotAllowed) {
    return error.message === 'secret-key'
      ? 'La clave configurada es secreta. Usar la clave pública (anon o publishable) y cambiar la secreta en Supabase.'
      : NO_ACCESS;
  }
  return isCloud
    ? 'No se pudo conectar con Supabase. Revisar la conexión y que el proyecto no esté pausado.'
    : 'El navegador no permite guardar datos. Revisar la configuración de privacidad.';
}

export function useStore() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState('');
  const current = useRef<AppData | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    try {
      const result = await repository.load();
      current.current = result.data;
      setData(result.data);
      setError(result.recovered ? 'Los datos guardados estaban dañados. Se guardó una copia y se inició con datos vacíos.' : '');
    } catch (problem) {
      if (problem instanceof AuthRequired || problem instanceof NotAllowed) {
        current.current = null;
        setData(null);
      }
      setError(loadMessage(problem));
    }
  }, []);

  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(task);
    queue.current = next.catch(() => undefined);
    return next;
  }, []);

  useEffect(() => {
    const reload = () => void enqueue(load);
    const onStorage = (event: StorageEvent) => {
      if (!isCloud && event.key === STORAGE_KEY) reload();
    };
    const onFocus = () => {
      if (isCloud) reload();
    };
    reload();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
    };
  }, [load, enqueue]);

  const update = useCallback((change: (previous: AppData) => AppData) => enqueue(async (): Promise<boolean> => {
    if (!current.current) return false;
    const previous = current.current;
    const next = change(previous);
    if (isCloud) {
      const actor = await currentActor();
      next.settings.updatedBy = actor;
      const previousProducts = new Map(previous.products.map((item) => [item.id, item]));
      const previousSales = new Map(previous.sales.map((item) => [item.id, item]));
      const previousCategories = new Map(previous.settings.categories.map((item) => [item.id, item]));
      next.products = next.products.map((item) => {
        const old = previousProducts.get(item.id);
        return old === item || JSON.stringify(old) === JSON.stringify(item) ? item : { ...item, updatedBy: actor };
      });
      next.sales = next.sales.map((item) => {
        const old = previousSales.get(item.id);
        return old === item || JSON.stringify(old) === JSON.stringify(item) ? item : { ...item, updatedBy: actor };
      });
      next.settings.categories = next.settings.categories.map((item) => {
        const old = previousCategories.get(item.id);
        return old === item || JSON.stringify(old) === JSON.stringify(item) ? item : { ...item, updatedBy: actor };
      });
    }
    try {
      try {
        await repository.save(next);
      } catch (problem) {
        if (!(problem instanceof Conflict)) throw problem;
        await load();
        setError('Otra persona cambió los datos. Se cargó la versión nueva: revisar y volver a guardar.');
        return false;
      }
    } catch {
      setError(isCloud
        ? 'No se pudo guardar en Supabase. Revisar la conexión e intentar de nuevo.'
        : 'No se pudo guardar. El almacenamiento del navegador puede estar lleno o bloqueado.');
      return false;
    }
    current.current = next;
    setData(next);
    setError('');
    return true;
  }), [enqueue, load]);

  return { data, error, update, reload: load };
}
