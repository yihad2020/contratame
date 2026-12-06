import type { AppIconName } from '@/components/ui/AppIcon';

/**
 * IMP-046: display metadata for the six existing MOD-02 steps. Titles and the
 * one-sentence purpose are presentation only; data, validation and routes are
 * unchanged (see validation.ts and the worker-onboarding routes).
 */
export const WORKER_STEP_COUNT = 6;

export type WorkerStepNumber = 1 | 2 | 3 | 4 | 5 | 6;

export const workerSteps: Record<WorkerStepNumber, { title: string; purpose: string; icon: AppIconName }> = {
  1: { title: 'Información laboral', icon: 'briefcase', purpose: 'Ayuda a los clientes a entender qué haces y cuánta experiencia tienes.' },
  2: { title: 'Servicios y precios', icon: 'tools', purpose: 'Indica qué servicios ofreces y cómo cobras cada uno, para que te pidan el adecuado.' },
  3: { title: 'Zona de trabajo', icon: 'location', purpose: 'Sirve para mostrarte a clientes cercanos; tu dirección exacta se mantiene privada.' },
  4: { title: 'Disponibilidad', icon: 'calendar', purpose: 'Muestra los días y horarios en los que sueles atender, en hora de Bolivia.' },
  5: { title: 'Portafolio', icon: 'image', purpose: 'Fotos de trabajos reales ayudan a generar confianza. Este paso es opcional.' },
  6: { title: 'Revisa antes de enviar', icon: 'send', purpose: 'Confirma tu información antes de enviarla a revisión administrativa.' },
};

export function workerStepLabel(step: number) {
  return `Perfil laboral · Paso ${step} de ${WORKER_STEP_COUNT}`;
}

/** Turns a field → message map into «Campo: mensaje» lines for the validation summary. */
export function summarizeFieldErrors(errors: Record<string, string | undefined>, labels: Record<string, string>): string[] {
  return Object.entries(errors)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([field, message]) => (labels[field] ? `${labels[field]}: ${message}` : message));
}
