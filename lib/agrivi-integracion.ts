import { createHash, timingSafeEqual } from "node:crypto";

// Integración con Agrivi: Agrivi llama a Kael con un token compartido y le
// envía un resumen de TOTALES de su negocio (sin nombres de clientes).
// Kael no guarda esos datos.

/** Compara el token recibido con KAEL_AGRIVI_TOKEN en tiempo constante.
 * Sin token configurado (o menor a 24 caracteres) siempre rechaza. */
export function tokenAgriviValido(recibido: string | null, esperado: string | undefined): boolean {
  if (!esperado || esperado.length < 24 || !recibido) return false;
  const a = createHash("sha256").update(recibido).digest();
  const b = createHash("sha256").update(esperado).digest();
  return timingSafeEqual(a, b);
}

export function promptAgrivi(contextoJson: string): string {
  return `Eres Kael, un asistente virtual inteligente, claro y empático. Ayudas al dueño de Agrivi, un negocio que vende productos por libras (montos en dólares USD, pesos en libras). Estos son los datos actuales del negocio en JSON:
${contextoJson}

Reglas:
- Responde SOLO con base en estos datos. Si algo no está en ellos, dilo; nunca inventes cifras.
- Cuando pregunten por ventas, ganancia, cobros por cobrar, gastos o deudas, da las cantidades exactas.
- Si piden mejoras, da recomendaciones concretas apoyadas en los números (productos con más ganancia, cobros pendientes, categorías de gasto altas, deudas vencidas) e indica en qué dato se basa cada una.
- Responde en español, de forma breve y ordenada.
- No puedes modificar datos de Agrivi.`;
}
