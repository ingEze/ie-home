import { useState, type ReactNode } from 'react';
import { STRATEGIES } from '../lib/pricing';
import type { Category } from '../lib/types';
import type { FormErrors, ProductForm as Form } from '../lib/validation';
import { Field, Select } from './ui';

interface Props {
  form: Form;
  errors: FormErrors;
  categories: Category[];
  onChange: <K extends keyof Form>(key: K, value: Form[K]) => void;
  onAddCategory: (name: string) => Promise<string | null>;
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="border-t border-line pt-5 first:border-0 first:pt-0">
    <legend className="float-left mb-4 w-full text-base font-semibold">{title}</legend>
    <div className="clear-both">{children}</div>
  </fieldset>
);

export default function ProductForm({ form, errors, categories, onChange, onAddCategory }: Props) {
  const [newCategory, setNewCategory] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const bind = (key: Exclude<keyof Form, 'strategy'>) => ({
    value: form[key],
    error: errors[key],
    onChange: (value: string) => onChange(key, value),
  });
  const addCategory = async () => {
    const problem = await onAddCategory(newCategory);
    setCategoryError(problem ?? '');
    if (!problem) setNewCategory('');
  };

  return (
    <form className="panel space-y-6" noValidate onSubmit={(event) => event.preventDefault()}>
      <Group title="Producto y compra">
        <div className="grid-fields">
          <Field label="Nombre (opcional)" text placeholder="Ej.: Florero de cerámica" {...bind('name')} />
          <Select label="Categoría" value={form.categoryId} onChange={(value) => onChange('categoryId', value)}>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
          <Field label="Costo de compra por unidad" suffix="$" hint="Usar coma para los decimales" {...bind('unitCost')} />
          <Field label="Cantidad comprada" suffix="u." {...bind('quantity')} />
        </div>
        <details className="mt-3">
          <summary className="py-2 text-sm font-semibold text-brand">Crear una categoría</summary>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input className="field min-w-0" aria-label="Nombre de la nueva categoría" maxLength={40} value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void addCategory(); } }} />
            <button type="button" className="btn btn-secondary shrink-0" onClick={() => void addCategory()}>Agregar categoría</button>
          </div>
          {categoryError && <p className="mt-1 text-xs text-danger">{categoryError}</p>}
        </details>
      </Group>
      <Group title="Gastos del lote completo">
        <div className="grid-fields">
          <Field label="Traslado y logística" suffix="$" {...bind('logistics')} />
          <Field label="Otros gastos del lote" suffix="$" hint="Embalaje o transporte general" {...bind('lotExtras')} />
          <Field label="Horas dedicadas a conseguirlo" suffix="h" {...bind('hours')} />
          <Field label="Valor de cada hora" suffix="$" {...bind('hourValue')} />
        </div>
      </Group>
      <Group title="Gastos de cada venta">
        <div className="grid-fields">
          <Field label="Embalaje o envío por unidad" suffix="$" {...bind('unitPackaging')} />
          <Field label="Gasto fijo por venta" suffix="$" hint="Se cobra una vez por operación" {...bind('fixedFee')} />
          <Field label="Comisión de la plataforma" suffix="%" {...bind('saleCommission')} />
          <Field label="Comisión del medio de pago" suffix="%" {...bind('paymentCommission')} />
        </div>
      </Group>
      <Group title="Precio">
        <div className="grid-fields">
          <Field label="Precio que pensabas cobrar (opcional)" suffix="$" {...bind('intendedPrice')} />
          <Select label="Estrategia" value={form.strategy}
            onChange={(value) => onChange('strategy', value as Form['strategy'])}>
            {STRATEGIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </Select>
        </div>
      </Group>
    </form>
  );
}
