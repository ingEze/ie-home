import type { Advisor, AdvisorContext } from './types';

export function ruleAdvice({ input, category, analysis }: AdvisorContext): string[] {
  const { costs, intended, recommended } = analysis;
  const tips: string[] = [];
  if (intended && intended.profit < 0) {
    tips.push('Con el precio pensado cada venta deja pérdida. Conviene subirlo o bajar costos antes de publicar.');
  } else if (intended && intended.marginBps < category.minMarginBps) {
    tips.push('El precio pensado deja un margen menor al mínimo definido para la categoría.');
  }
  if (costs.sharedPerUnit * 4 > costs.unitCost) {
    tips.push('Los gastos compartidos pesan más de una cuarta parte del costo unitario. Una compra más grande o un traslado conjunto los repartiría mejor.');
  }
  if (costs.commissionBps >= 1000) {
    tips.push('Las comisiones superan el 10 % del precio. Vale comparar otros medios de pago o canales de venta.');
  }
  if (input.quantity >= 2 && recommended && recommended.marginBps > category.minMarginBps) {
    tips.push('Hay margen para probar un combo de dos unidades. Calculalo en Promociones antes de ofrecerlo.');
  }
  if (input.hours === 0 || input.hourValue === 0) {
    tips.push('No se cargó el valor del tiempo de compra. Si lo incluís, el costo real será más fiel.');
  }
  if (tips.length === 0) {
    tips.push('Los números están en orden según tus parámetros. Probá el precio y revisá cómo responde la demanda.');
  }
  return tips;
}

export const ruleAdvisor: Advisor = {
  source: 'rules',
  async advise(context) {
    return ruleAdvice(context);
  },
};
