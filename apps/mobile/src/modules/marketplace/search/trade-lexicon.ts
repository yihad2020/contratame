/**
 * IMP-069 — Spanish / Bolivian vocabulary for each trade.
 *
 * To teach the search a new word, add it to the right list; accents, plurals and
 * gender are handled by the engine, so one natural form is enough.
 *
 * - categorySlugs: categories that solve the need (`service_categories.slug`). A slug that
 *   does not exist yet is ignored and starts working as soon as the category is created.
 * - relatedSlugs: neighbouring categories, offered only as weaker alternatives.
 * - names: ways of naming the trade itself.
 * - core: objects or jobs that identify the trade even when read in a service title.
 * - terms: needs people type. They point to the trade but are too broad to judge a title.
 * - suggestions: ready-to-run example searches.
 */
export type TradeConcept = {
  id: string;
  label: string;
  categorySlugs: string[];
  relatedSlugs: string[];
  names: string[];
  core: string[];
  terms: string[];
  suggestions: string[];
};

export const tradeConcepts: TradeConcept[] = [
  {
    id: 'plomeria',
    label: 'Plomería',
    categorySlugs: ['plomeria'],
    relatedSlugs: ['construccion'],
    names: [
      'plomería', 'plomero', 'sanitario', 'fontanería', 'fontanero', 'gasfitero', 'gasfitería',
    ],
    core: [
      'cañería', 'tubería', 'grifería', 'grifo', 'desagüe', 'alcantarillado', 'fuga de agua',
    ],
    terms: [
      'fuga', 'fuga de gas', 'gotera de agua', 'goteo', 'caño', 'cañito', 'tubo', 'canilla',
      'pila de agua', 'llave de paso', 'llave de agua', 'agua', 'baño', 'inodoro', 'taza de baño',
      'lavamanos', 'lavabo', 'lavaplatos', 'ducha', 'calefón', 'termotanque', 'tanque de agua',
      'bomba de agua', 'sifón', 'destapar', 'destape', 'atasco', 'tapado', 'cámara séptica',
      'pozo séptico', 'presión de agua', 'gas', 'garrafa', 'sanitarios',
    ],
    suggestions: ['Fuga de agua', 'Destapar desagüe', 'Instalar grifería'],
  },
  {
    id: 'electricidad',
    label: 'Electricidad',
    categorySlugs: ['electricidad'],
    relatedSlugs: [],
    names: [
      'electricidad', 'electricista', 'eléctrico', 'instalación eléctrica',
    ],
    core: [
      'cortocircuito', 'corto circuito', 'tomacorriente', 'tablero eléctrico', 'cableado',
      'iluminación', 'luminaria',
    ],
    terms: [
      'enchufe', 'luz', 'luces', 'cable', 'tablero', 'foco', 'lámpara', 'interruptor', 'térmico',
      'disyuntor', 'fusible', 'corriente', 'apagón', 'sin luz', 'medidor de luz', 'voltaje',
      'chispa', 'puesta a tierra', 'ventilador', 'timbre', 'ducha eléctrica', 'panel solar',
    ],
    suggestions: ['Cortocircuito', 'Instalar tomacorriente', 'Revisar tablero eléctrico'],
  },
  {
    id: 'aire-acondicionado',
    label: 'Aire acondicionado',
    categorySlugs: ['aire-acondicionado', 'climatizacion', 'refrigeracion'],
    relatedSlugs: ['electricidad'],
    names: [
      'aire acondicionado', 'climatización', 'refrigeración', 'técnico en aire',
    ],
    core: [
      'split', 'ac',
    ],
    terms: [
      'aire', 'clima', 'acondicionado', 'aire central', 'carga de gas', 'enfriar', 'no enfría',
      'refrigerante', 'frigorista', 'calefacción',
    ],
    suggestions: ['Aire acondicionado', 'Mantenimiento de split'],
  },
  {
    id: 'cerrajeria',
    label: 'Cerrajería',
    categorySlugs: ['cerrajeria'],
    relatedSlugs: ['carpinteria'],
    names: [
      'cerrajería', 'cerrajero',
    ],
    core: [
      'cerradura', 'chapa de puerta', 'candado',
    ],
    terms: [
      'llave', 'chapa', 'copia de llave', 'duplicado de llave', 'puerta trancada', 'abrir puerta',
      'cerrojo', 'picaporte', 'caja fuerte',
    ],
    suggestions: ['Cambiar cerradura', 'Abrir puerta trancada'],
  },
  {
    id: 'pintura',
    label: 'Pintura',
    categorySlugs: ['pintura'],
    relatedSlugs: ['construccion'],
    names: [
      'pintura', 'pintor', 'pintar',
    ],
    core: [
      'empapelado', 'barnizado', 'pintado',
    ],
    terms: [
      'pared', 'fachada', 'humedad', 'muro', 'brocha', 'rodillo', 'látex', 'barniz', 'barnizar',
      'empapelar', 'color', 'estuco', 'enduido', 'impermeabilizar', 'moho',
    ],
    suggestions: ['Pintar una pared', 'Tratar humedad', 'Pintar fachada'],
  },
  {
    id: 'carpinteria',
    label: 'Carpintería',
    categorySlugs: ['carpinteria'],
    relatedSlugs: [],
    names: [
      'carpintería', 'carpintero', 'ebanista', 'ebanistería',
    ],
    core: [
      'mueble', 'madera', 'ropero', 'melamina',
    ],
    terms: [
      'puerta', 'armario', 'clóset', 'placard', 'estante', 'repisa', 'mesa', 'silla', 'cama',
      'cajón', 'gabinete', 'mueble de cocina', 'marco de puerta', 'machimbre', 'piso de madera', 'parquet',
      'bisagra', 'armar mueble',
    ],
    suggestions: ['Armar un mueble', 'Reparar una puerta', 'Ropero a medida'],
  },
  {
    id: 'jardineria',
    label: 'Jardinería',
    categorySlugs: ['jardineria'],
    relatedSlugs: [],
    names: [
      'jardinería', 'jardinero', 'paisajismo', 'paisajista',
    ],
    core: [
      'jardín', 'césped', 'poda', 'pasto',
    ],
    terms: [
      'podar', 'árbol', 'planta', 'grama', 'maleza', 'hierba', 'yuyo', 'chaqueo', 'corte de pasto',
      'cortar pasto', 'riego', 'sistema de riego', 'maceta', 'flores', 'patio', 'fumigar jardín',
      'palmera',
    ],
    suggestions: ['Cortar el pasto', 'Podar un árbol'],
  },
  {
    id: 'limpieza',
    label: 'Limpieza',
    categorySlugs: ['limpieza'],
    relatedSlugs: [],
    names: [
      'limpieza', 'limpiador', 'limpiadora', 'limpiar', 'aseo',
    ],
    core: [
      'desinfección', 'lavado de sofá', 'lavado de alfombra', 'lavado de tapiz',
    ],
    terms: [
      'desinfectar', 'sucio', 'polvo', 'mancha', 'barrer', 'trapear', 'lavado', 'lavar', 'alfombra',
      'sofá', 'tapiz', 'vidrio', 'ventana', 'fin de obra',       'ama de llaves', 'planchado', 'planchar', 'fumigación', 'fumigar', 'limpieza de tanque',
      'limpiar tanque',
    ],
    suggestions: ['Limpieza profunda', 'Lavar sofá', 'Limpieza fin de obra'],
  },
  {
    id: 'construccion',
    label: 'Construcción',
    categorySlugs: ['construccion', 'albanileria'],
    relatedSlugs: ['pintura'],
    names: [
      'construcción', 'construir', 'albañilería', 'albañil', 'constructor', 'maestro de obra',
      'contratista',
    ],
    core: [
      'obra', 'remodelación', 'refacción', 'ampliación', 'revoque', 'mampostería',
    ],
    terms: [
      'techo', 'tejado', 'teja', 'calamina', 'ladrillo', 'cemento', 'hormigón', 'concreto',
      'remodelar', 'refaccionar', 'ampliar', 'cerámica', 'cerámico', 'piso', 'porcelanato',
      'azulejo', 'contrapiso', 'muralla', 'barda', 'columna', 'losa', 'viga', 'revocar', 'grieta',
      'rajadura', 'drywall', 'yeso', 'cielo falso', 'gotera', 'gotera de techo', 'vereda',
      'demolición', 'demoler',
    ],
    suggestions: ['Remodelar un baño', 'Colocar cerámica', 'Reparar gotera del techo'],
  },
  {
    id: 'mecanica',
    label: 'Mecánica',
    categorySlugs: ['mecanica'],
    relatedSlugs: [],
    names: [
      'mecánica', 'mecánico', 'electricista automotriz', 'mecánica automotriz', 'taller mecánico',
    ],
    core: [
      'automotriz', 'automóvil', 'vehículo',
    ],
    terms: [
      'auto', 'carro', 'coche', 'moto', 'motocicleta', 'camioneta', 'vagoneta', 'motor', 'freno',
      'embrague', 'caja de cambio', 'batería', 'llanta', 'neumático', 'aceite', 'cambio de aceite',
      'suspensión', 'amortiguador', 'radiador', 'alternador', 'arranque', 'no arranca',
      'puerta de auto', 'luz de auto', 'aire de auto', 'chapería',
    ],
    suggestions: ['Revisar frenos', 'Cambio de aceite', 'El auto no arranca'],
  },
  {
    id: 'herreria',
    label: 'Herrería y soldadura',
    categorySlugs: ['herreria', 'soldadura', 'metalmecanica'],
    relatedSlugs: ['construccion'],
    names: [
      'herrería', 'herrero', 'soldadura', 'soldador',
    ],
    core: [
      'reja', 'portón', 'estructura metálica',
    ],
    terms: [
      'soldar', 'fierro', 'hierro', 'metal', 'baranda', 'puerta de garaje', 'portón eléctrico',
      'malla olímpica',
    ],
    suggestions: ['Soldar una reja', 'Reparar portón'],
  },
  {
    id: 'electrodomesticos',
    label: 'Electrodomésticos',
    categorySlugs: ['electrodomesticos', 'linea-blanca'],
    relatedSlugs: ['electricidad'],
    names: [
      'electrodoméstico', 'línea blanca', 'técnico en electrodomésticos',
    ],
    core: [
      'lavadora', 'heladera', 'refrigerador', 'microondas',
    ],
    terms: [
      'freezer', 'congelador', 'secadora', 'horno', 'cocina a gas', 'licuadora', 'televisor', 'tele',
    ],
    suggestions: ['Reparar lavadora', 'Reparar heladera'],
  },
  {
    id: 'informatica',
    label: 'Soporte técnico',
    categorySlugs: ['informatica', 'soporte-tecnico', 'tecnologia'],
    relatedSlugs: [],
    names: [
      'soporte técnico', 'informática', 'informático', 'técnico en computación',
    ],
    core: [
      'computadora', 'laptop', 'celular', 'cámara de seguridad',
    ],
    terms: [
      'pc', 'notebook', 'impresora', 'wifi', 'internet', 'red', 'redes', 'router', 'módem',
      'cable de red', 'formatear', 'virus', 'pantalla rota', 'teléfono', 'tablet',
    ],
    suggestions: ['Reparar computadora', 'Configurar wifi'],
  },
];

/** Connectors and courtesy words that carry no search meaning. */
export const searchStopwords = new Set([
  'a', 'al', 'algo', 'alguien', 'algun', 'alguna', 'ayuda', 'barato', 'barata', 'buen', 'buena', 'bueno', 'busco', 'buscar',
  'cerca', 'cercano', 'con', 'contratar', 'cual', 'de', 'del', 'el', 'en', 'es', 'esta', 'hola', 'la', 'las', 'lo', 'los',
  'me', 'mi', 'mis', 'necesito', 'o', 'para', 'persona', 'por', 'porfavor', 'favor', 'que', 'quien', 'quiero', 'se', 'su',
  'un', 'una', 'uno', 'unos', 'unas', 'urgente', 'y', 'ya',
]);

/** Actions and places shared by every trade: they never decide a match on their own. */
export const genericSearchWords = new Set([
  'arreglar', 'arreglo', 'cambiar', 'cambio', 'casa', 'colocar', 'departamento', 'domicilio', 'domiciliario', 'hacer', 'hogar',
  'instalacion', 'instalaciones', 'instalar', 'mantenimiento', 'nuevo', 'nueva', 'oficina', 'poner', 'reparacion',
  'reparaciones', 'reparar', 'revisar', 'revision', 'roto', 'rota', 'servicio', 'servicios', 'tecnico', 'trabajador',
  'trabajadores', 'trabajo', 'trabajos',
]);
