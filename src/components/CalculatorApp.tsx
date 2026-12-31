import { useEffect, useState } from 'react';
import { centsToInput } from '../lib/money';
import { emptyForm, formFromProduct, parseProductForm, type ProductForm as Form } from '../lib/validation';
import ProductForm from './ProductForm';
import Results from './Results';
import { useStore } from './useStore';
import { Loading, Notice } from './ui';

const DRAFT_KEY = 'ie-home:borrador';

interface Draft {
  id: string | null;
  form: Form;
}

function readDraft(): Draft | null {
  try {
    const value = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Draft | null;
    if (!value || typeof value.form !== 'object') return null;
    const form = { ...emptyForm(''), ...value.form };
    const valid = Object.values(form).every((item) => typeof item === 'string');
    return valid ? { id: value.id, form } : null;
  } catch {
    return null;
  }
}

export default function CalculatorApp() {
  const { data, error, update } = useStore();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!data || draft) return;
    const requested = new URLSearchParams(location.search).get('id');
    const product = data.products.find((item) => item.id === requested);
    const fallback = data.settings.categories[0]!.id;
    if (product) {
      setDraft({ id: product.id, form: formFromProduct(product) });
      history.replaceState(null, '', '/');
    } else {
      setDraft(readDraft() ?? { id: null, form: emptyForm(fallback) });
    }
  }, [data, draft]);

  useEffect(() => {
    if (!draft) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      setMessage('No se pudo conservar el borrador en este navegador.');
    }
  }, [draft]);

  if (!data || !draft) return <Loading error={error} />;

  const { settings } = data;
  const category = settings.categories.find((item) => item.id === draft.form.categoryId) ?? settings.categories[0]!;
  const form = { ...draft.form, categoryId: category.id };
  const { input, errors } = parseProductForm(form);
  const visibleErrors = submitted
    ? errors
    : Object.fromEntries(Object.entries(errors).filter(([key]) => form[key as keyof Form] !== ''));

  const change = <K extends keyof Form>(key: K, value: Form[K]) => {
    setMessage('');
    setDraft((previous) => previous && { ...previous, form: { ...previous.form, [key]: value } });
  };

  const addCategory = async (raw: string) => {
    const name = raw.trim();
    if (!name) return 'Escribir un nombre';
    if (settings.categories.some((item) => item.name.toLowerCase() === name.toLowerCase())) return 'Esa categoría ya existe';
    const id = crypto.randomUUID();
    const saved = await update((previous) => ({
      ...previous,
      settings: { ...previous.settings, categories: [...previous.settings.categories, { ...category, id, name }] },
    }));
    if (saved) change('categoryId', id);
    return saved ? null : 'No se pudo guardar';
  };

  const save = async () => {
    setSubmitted(true);
    if (!input) {
      setMessage('Revisar los datos marcados en el formulario.');
      return;
    }
    const exists = data.products.some((item) => item.id === draft.id);
    const id = exists ? draft.id! : crypto.randomUUID();
    const product = { ...input, id, updatedAt: new Date().toISOString() };
    const saved = await update((previous) => ({
      ...previous,
      products: exists
        ? previous.products.map((item) => (item.id === id ? product : item))
        : [product, ...previous.products],
    }));
    if (saved) {
      setDraft({ id, form });
      setMessage(exists ? 'Cambios guardados.' : 'Producto guardado.');
    }
  };

  const reset = () => {
    setDraft({ id: null, form: emptyForm(category.id) });
    setSubmitted(false);
    setMessage('');
  };

  return (
    <div className="space-y-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <ProductForm form={form} errors={visibleErrors} categories={settings.categories} onChange={change} onAddCategory={addCategory} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => void save()}>{data.products.some((item) => item.id === draft.id) ? 'Guardar cambios' : 'Guardar producto'}</button>
            <button type="button" className="btn btn-secondary" onClick={reset}>Nuevo cálculo</button>
          </div>
          {message && <Notice tone={input ? 'info' : 'warn'}>{message}</Notice>}
        </div>
        <div aria-live="polite">
          {input ? (
            <Results input={input} category={category} currency={settings.currency} roundingStep={settings.roundingStep}
              onStrategy={(strategy) => change('strategy', strategy)}
              onPrice={(cents) => change('intendedPrice', centsToInput(cents))} />
          ) : (
            <div className="panel">
              <h2 className="text-lg font-semibold">Tu precio aparece acá</h2>
              <p className="mt-2 text-muted">Cargá el costo por unidad y la cantidad comprada para ver el costo real, el precio mínimo y el recomendado.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
