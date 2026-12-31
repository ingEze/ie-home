# IE Home: calculadora de rentabilidad

Aplicación web para calcular costos reales, precios de venta, promociones y ganancias. Hecha con Astro, React, TypeScript y Tailwind CSS. Los datos se guardan en el navegador o, si se configura, en Supabase.

## Qué instalar

Solo una cosa: **Node.js 24 LTS**, desde https://nodejs.org (incluye npm). La versión mínima es 22.23.4. Se comprueba con:

```
node -v
```

No hace falta instalar Astro, React ni Tailwind por separado. La primera ejecución los descarga, así que requiere internet.

## Cómo ejecutar

1. Descomprimir el ZIP (en Windows: clic derecho, "Extraer todo").
2. Abrir la carpeta `ie-home`.
3. Windows: doble clic en `iniciar.bat`. Mac o Linux: abrir una terminal en la carpeta y ejecutar `bash iniciar.sh`.

El navegador se abre en la dirección que muestra la consola (normalmente http://localhost:4321). Para cerrar la aplicación, presionar `Ctrl + C`.

De forma manual:

```
npm ci
npm start
```

| Comando | Para qué sirve |
| --- | --- |
| `npm run dev` | Desarrollo con recarga automática |
| `npm run build` | Genera la versión de producción en `dist` |
| `npm run preview` | Sirve la versión ya generada |
| `npm test` | Pruebas de los cálculos |
| `npm run check` | Revisión de tipos |

## Supabase: datos compartidos, login y registro

Sin las variables de entorno la aplicación funciona guardando en el navegador, sin cuentas.

### 1. Base de datos

1. Crear una cuenta y un proyecto en https://supabase.com.
2. En **Authentication > Users > Add user**, crear tu cuenta con correo y contraseña, marcando la confirmación automática.
3. En **SQL Editor**, pegar todo `supabase/schema.sql` y ejecutarlo.
4. En el mismo editor, con tu correo real:

```sql
select public.ie_set_owner('tu@correo.com');
```

### 2. Configuración de Authentication

| Opción | Valor | Motivo |
| --- | --- | --- |
| Allow new users to sign up | Activado | Sin esto tu socio no puede registrarse. La base rechaza a quien no tenga un link válido |
| Confirm email | Desactivado | El envío de correo incluido en Supabase solo llega a miembros de tu organización |
| Proveedor Email | Activado | Es el ingreso con correo y contraseña |
| Largo mínimo de contraseña | 8 | Igual que el formulario |

Después de ejecutar el SQL y `ie_set_owner`, ya no se pueden crear usuarios desde el panel de Supabase: solo con un link.

### 3. Variables de entorno

Copiar `.env.example` como `.env`:

```
PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
PUBLIC_SUPABASE_KEY=tu-clave-publica
PUBLIC_SITE_URL=https://la-direccion-donde-publicas-la-app
```

La clave es la **publishable** o **anon**. Nunca usar `secret` ni `service_role`: todo lo que empieza con `PUBLIC_` queda visible en el navegador. `PUBLIC_SITE_URL` arma el link de invitación; si queda vacía se usa la dirección actual. Después de cambiar el `.env`, volver a ejecutar o publicar.

### 4. Invitar a tu socio

1. Ingresar y abrir **Ajustes > Invitar socio**.
2. Elegir el vencimiento, generar el link y enviárselo.
3. Tu socio lo abre y crea su cuenta con correo y contraseña.

El link se borra al usarse, al vencer, al anularlo o al generar otro. Cualquiera que tenga el link puede usarlo antes que tu socio, así que conviene enviarlo por un medio privado y revisar la lista de cuentas en Ajustes.

No hay recuperación de contraseña dentro de la aplicación. Si la olvida tu socio, eliminar su cuenta en Ajustes e invitarlo de nuevo.

Si ya tenías productos en el navegador, usar **Ajustes > Cuenta > Subir a Supabase**. El plan gratis pausa el proyecto tras una semana sin actividad y no hace copias automáticas.

## Publicar en Vercel

El plan gratis de Vercel (Hobby) es solo para uso personal o no comercial según sus términos (https://vercel.com/terms). Para un negocio corresponde un plan pago.

1. Crear una cuenta en https://vercel.com.
2. Subir esta carpeta a un repositorio de GitHub y elegir "Add New > Project" para importarlo. Vercel detecta Astro y no hace falta configurar nada.

Alternativa sin GitHub, desde la carpeta del proyecto:

```
npx vercel --prod
```

Sin Supabase no hay usuarios ni contraseña: cada navegador ve solo sus propios datos, y la dirección local y la publicada no los comparten. Para pasarlos, usar "Ajustes > Copia de seguridad".

## Primeros pasos

1. En **Ajustes**, revisar moneda, redondeo, socios y márgenes por categoría.
2. En **Calculadora**, cargar un producto y guardarlo.
3. En **Promociones**, probar packs, descuentos, precios mayoristas y combos.
4. En **Panel**, revisar inversión, ingresos y reparto.

Los números se escriben con coma decimal (`1500,50`). El punto se entiende como separador de miles cuando agrupa de a tres (`1.500`).

## Cómo se calcula

| Dato | Fórmula |
| --- | --- |
| Costo de adquisición | compra + traslado + otros gastos del lote + horas × valor por hora |
| Costo real por unidad | costo de adquisición ÷ cantidad + embalaje por unidad |
| Ganancia por venta | precio − comisiones − gasto fijo − costo real |
| Margen | ganancia ÷ precio |
| Rentabilidad | ganancia ÷ costo real |
| Precio mínimo | menor precio cuya ganancia no es negativa |
| Precio recomendado | menor precio que alcanza el margen de la estrategia, redondeado hacia arriba |

Criterios:

- Los importes se manejan en centavos enteros para evitar errores de redondeo.
- El costo por unidad se redondea hacia arriba.
- El valor de tu tiempo cuenta como costo e inversión, aunque no sea dinero desembolsado.
- El panel supone que se vende todo el lote, de a una unidad por venta, con tu precio o, si no lo cargaste, con el recomendado. No incluye promociones.
- En un combo con comisiones distintas se usa la más alta, y lo mismo con el gasto fijo.
- Los márgenes iniciales (15, 30 y 45 %; mínimo 10 %) y los 2 socios son valores de ejemplo editables, no datos de mercado.
- No se calculan impuestos. Si corresponden, sumarlos como comisión o gasto y consultar con un contador.

## Inteligencia artificial

Las sugerencias actuales son reglas escritas en TypeScript. No usan IA ni envían datos afuera.

Para conectar una IA, crear un servicio propio y definir `PUBLIC_ADVISOR_URL` (ver `.env.example`) antes de generar la versión de producción. El servicio recibe por `POST` un JSON con `input`, `category` y `analysis` (importes en centavos, porcentajes en centésimas de punto) y responde:

```json
{ "advice": ["Primera sugerencia", "Segunda sugerencia"] }
```

La clave del proveedor de IA debe quedar en ese servicio, nunca en esta aplicación. El servicio debe permitir solicitudes desde el dominio publicado y limitar quién puede usarlo. La IA solo interpreta resultados: los cálculos no dependen de ella.

## Arquitectura

```
src/
  pages/          Una página Astro por sección
  layouts/        Estructura común y navegación
  components/     Islas de React (formularios y vistas)
  lib/            Lógica sin interfaz
    money.ts        Importes, porcentajes y lectura de números
    pricing.ts      Costos, precios y estrategias
    promotions.ts   Packs, descuentos, mayorista y combos
    dashboard.ts    Totales y reparto
    validation.ts   Validación de formularios
    storage.ts      Persistencia y validación de datos guardados
    advisor/        Sugerencias por reglas o por IA
  styles/         Tema de Tailwind
tests/            Pruebas de la lógica
```

`src/lib/repository.ts` elige entre el navegador (`storage.ts`) y Supabase (`cloud.ts`). Para otra base de datos, implementar la interfaz `DataRepository`.

## Aviso de dependencias

Al 30/12/2026, `npm audit` informa avisos en `svgo` y sus dependencias, que Astro usa al generar el sitio y que no se envían al navegador. No ejecutar `npm audit fix --force`: instala una versión anterior de Astro. Conviene actualizar cuando haya una corrección publicada.
