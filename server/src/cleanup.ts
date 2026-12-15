import { lt } from 'drizzle-orm';
import { db } from './db';
import { consultations } from './schema';

/**
 * Limpieza (plan gratis, 15-dic-2026):
 * - Solo borra consultas de más de 48 h (decisión de Angela).
 * - Los clientes ya NO se borran por no pagar: el plan es gratis para
 *   todo el mundo, así que toda cuenta se conserva.
 */
export async function runCleanup(): Promise<{ consultationsDeleted: number; clientsDeleted: number }> {
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const deletedConsultations = await db
    .delete(consultations)
    .where(lt(consultations.createdAt, cutoff))
    .returning({ id: consultations.id });
  const result = {
    consultationsDeleted: deletedConsultations.length,
    clientsDeleted: 0,
  };
  if (result.consultationsDeleted) {
    console.log('[cleanup]', result);
  }
  return result;
}

/** Limpieza ligera al abrir el panel / pedir historial / preguntar: solo consultas viejas. */
export async function cleanupConsultationsOnly(): Promise<void> {
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
  await db.delete(consultations).where(lt(consultations.createdAt, cutoff));
}

export function startCleanupInterval(): NodeJS.Timeout {
  return setInterval(
    () => {
      runCleanup().catch((err) => console.error('[cleanup] error:', err));
    },
    6 * 60 * 60 * 1000,
  );
}
