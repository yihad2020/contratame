import { legalConfig, legalValue } from '@/modules/legal/legal-config';

export type LegalSection = { key: string; title: string; paragraphs: string[] };

const c = legalConfig;
const contact = `Canal principal: ${legalValue(c.supportEmail)} · Canal telefónico: ${legalValue(c.supportPhone)}`;

/**
 * IMP-030 / RF-165. Draft terms. Plain-language, no legal advice, no claims
 * about certifications or compliance that have not been verified.
 */
export const termsSections: LegalSection[] = [
  {
    key: 'about',
    title: '1. Qué es Contrátame!',
    paragraphs: [
      `${c.productName} es una aplicación que conecta a clientes que necesitan un servicio con trabajadores que ofrecen sus servicios de forma independiente. ${c.productName} no presta los servicios publicados ni es empleador de los trabajadores.`,
      `Responsable: ${legalValue(c.legalName)} · NIT: ${legalValue(c.nit)} · Domicilio: ${legalValue(c.address)}.`,
    ],
  },
  {
    key: 'accounts',
    title: '2. Cuentas',
    paragraphs: [
      'Toda cuenta empieza como cliente. Quien quiera ofrecer servicios puede completar un perfil laboral, que se publica solo después de ser revisado y aprobado.',
      `Edad mínima para usar la app: ${legalValue(c.minimumAge)}.`,
      'Eres responsable de mantener tu contraseña en secreto y de la información que publicas. Debes informar datos veraces.',
    ],
  },
  {
    key: 'flow',
    title: '3. Solicitudes, cotizaciones y reservas',
    paragraphs: [
      'El cliente envía una solicitud; el trabajador puede responder con una cotización; si el cliente la acepta se crea una reserva con el precio y la fecha acordados.',
      'El precio, el alcance, los materiales y la forma de pago se acuerdan entre cliente y trabajador. La app registra lo acordado para que ambas partes puedan consultarlo.',
    ],
  },
  {
    key: 'conduct',
    title: '4. Uso permitido',
    paragraphs: [
      'No está permitido publicar información falsa, suplantar a otra persona, acosar, discriminar, pedir datos bancarios o contraseñas por el chat, ni usar la app para actividades ilegales.',
      'Podemos limitar o suspender cuentas que incumplan estas reglas, después de revisar los reportes recibidos.',
    ],
  },
  {
    key: 'reviews',
    title: '5. Reseñas',
    paragraphs: [
      'Solo el cliente de una reserva completada puede publicar una reseña. Puede publicarla con su nombre (nombre e inicial del apellido) o como «Usuario anónimo».',
      'Las reseñas anónimas siguen vinculadas internamente a la cuenta para moderación y prevención de fraude; no se muestran públicamente los datos de quien la publicó.',
    ],
  },
  {
    key: 'liability',
    title: '6. Responsabilidad',
    paragraphs: [
      'La aprobación de un perfil laboral significa que revisamos la información enviada; no garantiza la calidad de cada trabajo ni reemplaza tu propio criterio.',
      'La plataforma facilita el contacto y conserva el acuerdo registrado, pero el trabajador independiente responde por la ejecución del servicio y el cliente por la veracidad de su solicitud y el pago acordado directamente.',
    ],
  },
  {
    key: 'consumer',
    title: '7. Reclamos',
    paragraphs: [
      `Puedes escribirnos desde Ayuda › Hablar con soporte. ${contact}.`,
      'Puedes presentar un reclamo indicando la solicitud o reserva relacionada, los hechos y la solución esperada. Se registrará la fecha, se revisará la evidencia disponible y se comunicará una respuesta por el canal asociado a tu cuenta.',
      'La Ley N° 453 reconoce el derecho de usuarias, usuarios, consumidoras y consumidores a reclamar ante el proveedor y ante las autoridades competentes. Más información en Ayuda › Avisos.',
    ],
  },
  {
    key: 'changes',
    title: '8. Cambios',
    paragraphs: ['Si cambiamos estos términos publicaremos una nueva versión con su fecha de vigencia y te pediremos aceptarla cuando corresponda.'],
  },
];

/** IMP-030 / RF-166. Draft privacy notice covering the required topics. */
export const privacySections: LegalSection[] = [
  {
    key: 'controller',
    title: '1. Responsable',
    paragraphs: [`Responsable del tratamiento: ${legalValue(c.legalName)} · NIT: ${legalValue(c.nit)} · Domicilio: ${legalValue(c.address)} · ${contact}.`],
  },
  {
    key: 'data',
    title: '2. Datos que tratamos',
    paragraphs: [
      'Cuenta: nombre, apellido, correo, teléfono opcional y foto de perfil opcional.',
      'Perfil laboral: descripción, experiencia, servicios, precios, disponibilidad, zona pública aproximada, ubicación privada y fotos de portafolio.',
      'Actividad: solicitudes, cotizaciones, reservas, mensajes del chat, reseñas, favoritos, reportes, consultas de soporte y avisos.',
      'Dispositivo: si activas el acceso recordado, la sesión se guarda cifrada en tu teléfono; el desbloqueo biométrico lo verifica tu propio teléfono y la app no recibe tu huella ni tu rostro.',
    ],
  },
  {
    key: 'purpose',
    title: '3. Para qué los usamos',
    paragraphs: [
      'Para crear tu cuenta, mostrar perfiles laborales aprobados, gestionar solicitudes, cotizaciones, reservas, chat y reseñas, enviarte avisos, revisar reportes, atender consultas de soporte y prevenir fraude.',
      'No vendemos tus datos personales.',
    ],
  },
  {
    key: 'consent',
    title: '4. Consentimiento',
    paragraphs: [
      'Al crear tu cuenta te pedimos aceptar estos documentos; guardamos la versión aceptada y la fecha. Puedes pedir información o la revocación desde Ayuda › Privacidad, sin efecto retroactivo sobre lo ya realizado.',
      'Cuando exista una versión nueva, deberás leerla y aceptarla antes de continuar usando las funciones autenticadas.',
    ],
  },
  {
    key: 'sharing',
    title: '5. Con quién se comparten',
    paragraphs: [
      'Con la otra parte de una solicitud o reserva, solo lo necesario para coordinar el servicio. La dirección exacta del trabajo se comparte con el trabajador recién cuando existe una reserva; antes solo ve la zona aproximada.',
      'Con proveedores de infraestructura en la nube que alojan la base de datos y los archivos por encargo nuestro.',
      'Con autoridades, cuando exista una orden escrita de autoridad competente.',
    ],
  },
  {
    key: 'public',
    title: '6. Qué es público dentro de la app',
    paragraphs: [
      'Para personas con sesión iniciada: el perfil laboral aprobado (nombre visible, zona aproximada, servicios, portafolio, foto) y las reseñas. Las reseñas anónimas muestran «Usuario anónimo».',
    ],
  },
  {
    key: 'retention',
    title: '7. Cuánto tiempo los guardamos',
    paragraphs: [
      `Datos de cuenta después de cerrarla: ${legalValue(c.retention.accountDataAfterClosure)}.`,
      `Mensajes del chat: ${legalValue(c.retention.chatMessages)}. Consultas de soporte: ${legalValue(c.retention.supportTickets)}. Reseñas: ${legalValue(c.retention.reviews)}. Ubicación: ${legalValue(c.retention.locationData)}.`,
      'La app no elimina datos automáticamente al cumplirse un plazo. Puedes pedir la eliminación o anonimización de tus datos desde Ayuda › Hablar con soporte eligiendo «Privacidad»; el equipo revisa cada pedido y te responde por ese medio.',
    ],
  },
  {
    key: 'rights',
    title: '8. Tus derechos',
    paragraphs: [
      'Puedes pedir acceso, rectificación, actualización, cancelación, objeción y revocación del consentimiento. Escríbenos desde Ayuda › Hablar con soporte eligiendo «Privacidad».',
      'Puedes editar tu nombre, teléfono y foto desde Mi perfil.',
    ],
  },
  {
    key: 'security',
    title: '9. Seguridad',
    paragraphs: [
      'Aplicamos controles de acceso en la base de datos, archivos privados con enlaces temporales y almacenamiento cifrado de la sesión en el teléfono. Ningún sistema es infalible; avísanos si detectas un problema.',
    ],
  },
  {
    key: 'minors',
    title: '10. Menores de edad',
    paragraphs: [`Edad mínima: ${legalValue(c.minimumAge)}. No está dirigida a menores de esa edad.`],
  },
  {
    key: 'changes',
    title: '11. Cambios',
    paragraphs: ['Publicaremos cada nueva versión con su fecha de vigencia.'],
  },
];
