import type { AppIconName } from '@/components/ui/AppIcon';

export type HelpTopicKey =
  | 'faq'
  | 'safety'
  | 'how-it-works'
  | 'verification'
  | 'notices'
  | 'emergencies';

export type HelpEntry = { title: string; body: string };
export type HelpTopic = { key: HelpTopicKey; icon: AppIconName; title: string; subtitle: string; entries: HelpEntry[] };

/**
 * Official Bolivian emergency numbers verified on the Policía Boliviana site
 * (https://www.policia.bo/, "Números de emergencia", accessed 2026-11-20).
 * Ambulance numbers were not verified from a current official source, so the
 * app does not list them. See docs/09-legal/fuentes-oficiales-bolivia.md.
 */
export const verifiedEmergencyNumbers = [
  { label: 'Policía Boliviana (BOL 110)', number: '110' },
  { label: 'Bomberos', number: '119' },
] as const;

export const helpTopics: HelpTopic[] = [
  {
    key: 'faq',
    icon: 'help',
    title: 'Preguntas frecuentes',
    subtitle: 'Cuenta, perfil laboral, pagos y avisos',
    entries: [
      { title: '¿Necesito elegir un rol al registrarme?', body: 'No. Toda cuenta empieza como cliente. Si quieres ofrecer servicios, completa tu perfil laboral desde Inicio o Mi perfil; se publica cuando el equipo lo aprueba.' },
      { title: '¿Cómo cambio entre modo cliente y modo trabajador?', body: 'Si tu perfil laboral está aprobado, verás el selector de modo en Inicio. «Necesito un servicio» siempre está disponible.' },
      { title: '¿La app cobra o procesa pagos?', body: 'No. El precio y la forma de pago se acuerdan entre cliente y trabajador; la app registra lo acordado en la reserva.' },
      { title: '¿Por qué no recibo avisos?', body: 'Revisa la campana de Inicio. Los avisos se guardan en tu cuenta aunque no tengas la app abierta.' },
      { title: '¿Cómo cambio mi foto o mis datos?', body: 'En Mi perfil › Datos personales.' },
    ],
  },
  {
    key: 'safety',
    icon: 'shield',
    title: 'Seguridad y estafas',
    subtitle: 'Señales de alerta y cómo protegerte',
    entries: [
      { title: 'Nunca compartas contraseñas ni códigos', body: 'Nadie del equipo de Contrátame! te pedirá tu contraseña, códigos de verificación ni datos bancarios por chat.' },
      { title: 'Desconfía de adelantos inusuales', body: 'Si te piden pagar por adelantado fuera de lo acordado en la reserva, detente y repórtalo.' },
      { title: 'Mantén la conversación en la app', body: 'El chat de la solicitud deja constancia de lo acordado si luego necesitas ayuda.' },
      { title: 'Revisa el perfil y las reseñas', body: 'Antes de contratar, revisa el perfil laboral, su zona, servicios y reseñas.' },
      { title: 'Si algo no está bien', body: 'Reporta el perfil o la reserva, o escribe a soporte eligiendo «Seguridad o posible estafa». Si hay un riesgo inmediato, contacta a las autoridades.' },
    ],
  },
  {
    key: 'how-it-works',
    icon: 'info',
    title: 'Cómo funciona',
    subtitle: 'Solicitudes, cotizaciones, reservas, reseñas y reportes',
    entries: [
      { title: 'Solicitudes', body: 'Desde el perfil de un trabajador eliges un servicio y describes lo que necesitas, la zona y la fecha preferida.' },
      { title: 'Cotizaciones', body: 'El trabajador responde con un precio. Puede actualizarla mientras la solicitud siga abierta. Tú decides si aceptarla.' },
      { title: 'Reservas', body: 'Al aceptar una cotización se crea la reserva. El trabajador marca el inicio y el final; tú confirmas que terminó.' },
      { title: 'Reseñas', body: 'Cuando confirmas una reserva completada puedes calificar al trabajador con tu nombre (nombre e inicial del apellido) o como «Usuario anónimo».' },
      { title: 'Reportes', body: 'Puedes reportar un perfil laboral o una reserva. El equipo los revisa; un reporte no genera sanciones automáticas.' },
    ],
  },
  {
    key: 'verification',
    icon: 'certification',
    title: 'Verificación de trabajadores',
    subtitle: 'Qué significa el sello de perfil verificado',
    entries: [
      { title: 'Es gratuita', body: 'Un perfil laboral aparece como verificado cuando el equipo revisa y aprueba la información enviada. No tiene costo.' },
      { title: 'Qué no garantiza', body: 'La verificación no garantiza la calidad de cada trabajo. Revisa reseñas y acuerda los detalles en la app.' },
    ],
  },
  {
    key: 'notices',
    icon: 'document',
    title: 'Avisos y deslindes',
    subtitle: 'Alcance de la app y tus derechos como consumidor',
    entries: [
      { title: 'Intermediación', body: 'Contrátame! conecta clientes y trabajadores independientes. No presta los servicios publicados ni es empleador de los trabajadores.' },
      { title: 'Derechos de usuarias, usuarios, consumidoras y consumidores', body: 'La Constitución Política del Estado (Art. 75) y la Ley N° 453 reconocen, entre otros, el derecho a información fidedigna y a reclamar. Puedes reclamar primero al proveedor del servicio y también ante las autoridades competentes, como el Viceministerio de Defensa de los Derechos del Usuario y del Consumidor del Ministerio de Justicia y Transparencia Institucional, o la unidad municipal de defensa del consumidor de tu ciudad.' },
      { title: 'No es asesoría legal', body: 'Esta información es general y no reemplaza la orientación de una autoridad o un abogado.' },
      { title: 'Documentos legales', body: 'Los Términos y la Política de privacidad muestran su versión y fecha de vigencia. Si publicamos una versión nueva, te pediremos revisarla y aceptarla.' },
    ],
  },
  {
    key: 'emergencies',
    icon: 'error',
    title: 'Emergencias',
    subtitle: 'Qué hacer si hay un riesgo inmediato',
    entries: [
      { title: 'Contacta a las autoridades', body: 'Contrátame! no es un servicio de emergencias. Si tú u otra persona están en peligro, aléjate del lugar y contacta a las autoridades de inmediato.' },
      { title: 'Números oficiales', body: verifiedEmergencyNumbers.map((item) => `${item.label}: ${item.number}`).join(' · ') + '. Fuente: Policía Boliviana.' },
      { title: 'Después', body: 'Cuando estés a salvo, repórtalo en la app o escribe a soporte eligiendo «Seguridad o posible estafa».' },
    ],
  },
];

export function findHelpTopic(key: unknown): HelpTopic | null {
  return helpTopics.find((topic) => topic.key === key) ?? null;
}
