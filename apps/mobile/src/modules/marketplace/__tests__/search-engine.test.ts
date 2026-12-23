import {
  compareRankedResults,
  findSearchCategories,
  interpretSearch,
  rankSearchResults,
  suggestSearches,
  tradeNamesWithoutCategory,
} from '@/modules/marketplace/search/search-engine';
import { normalizeSearchText, typoDistance, typoMatch, wordMatchQuality } from '@/modules/marketplace/search/search-text';
import { tradeConcepts } from '@/modules/marketplace/search/trade-lexicon';
import type { MarketplaceCategory, MarketplaceResult } from '@/modules/marketplace/types';

const categories: MarketplaceCategory[] = [
  ['electricidad', 'Electricidad'], ['plomeria', 'Plomería'], ['carpinteria', 'Carpintería'], ['construccion', 'Construcción'],
  ['limpieza', 'Limpieza'], ['jardineria', 'Jardinería'], ['pintura', 'Pintura'], ['mecanica', 'Mecánica'],
].map(([slug, name], index) => ({ id: `category-${slug}`, slug, name, icon_key: slug, sort_order: index }));

function worker(id: string, slug: string, title: string, extra: Partial<MarketplaceResult> = {}): MarketplaceResult {
  return {
    worker_id: id, display_name: `Trabajador ${id}`, professional_bio: null, years_experience: 5, public_area_label: 'Centro',
    city: 'Santa Cruz de la Sierra', department: 'Santa Cruz', service_radius_m: 10000, service_id: `service-${id}-${slug}`,
    category_id: `category-${slug}`, category_name: categories.find((item) => item.slug === slug)?.name ?? slug, category_slug: slug,
    service_title: title, service_description: null, pricing_type: 'quote', price_bob: null, distance_m: null, total_count: 1,
    is_verified: false, ...extra,
  };
}

const catalogue = [
  worker('electric', 'electricidad', 'Instalaciones eléctricas seguras', { service_description: 'Tomacorrientes y tableros eléctricos.', public_area_label: 'Equipetrol' }),
  worker('plumber', 'plomeria', 'Instalaciones sanitarias y grifería', { display_name: 'Valeria C.' }),
  worker('leaks', 'plomeria', 'Plomería y reparación de fugas', { display_name: 'Jorge M.' }),
  worker('wood', 'carpinteria', 'Muebles y reparaciones en madera'),
  worker('build', 'construccion', 'Obra gruesa y refacciones'),
  worker('clean', 'limpieza', 'Limpieza profunda del hogar', { service_description: 'Limpieza de cocina, baño y vidrios.' }),
  worker('garden', 'jardineria', 'Mantenimiento de áreas verdes'),
  worker('paint', 'pintura', 'Acabados interiores'),
  worker('mechanic', 'mecanica', 'Diagnóstico a domicilio'),
];

const search = (query: string, rows = catalogue) => rankSearchResults(interpretSearch(query), rows);
const ids = (query: string, rows = catalogue) => search(query, rows).map((result) => result.worker_id);
const topCategory = (query: string) => search(query)[0]?.category_slug;

describe('IMP-069 search text', () => {
  test('ignores case, accents, punctuation and spacing', () => {
    expect(normalizeSearchText('  ¡PLOMERÍA,   Albañil!  ')).toBe('plomeria albanil');
    expect(normalizeSearchText('A/C y Wi-Fi')).toBe('ac y wifi');
    expect(normalizeSearchText(null)).toBe('');
  });

  test('joins plural and gender, accepts unfinished words and light typos', () => {
    expect(wordMatchQuality('llaves', 'llave')).toBe(1);
    expect(wordMatchQuality('electricas', 'electrico')).toBe(1);
    expect(wordMatchQuality('electri', 'electricidad')).toBeGreaterThan(0.8);
    expect(typoDistance('cerajeria', 'cerrajeria', 2)).toBe(1);
    expect(typoDistance('lzu', 'luz', 2)).toBe(1);
    expect(typoMatch('plmoria', 'plomeria')).toBe(2);
  });

  test('does not guess on short words or a different first letter', () => {
    expect(typoMatch('luz', 'lus')).toBeNull();
    expect(typoMatch('cintura', 'pintura')).toBeNull();
    expect(typoMatch('montaje', 'mecanica')).toBeNull();
  });
});

describe('IMP-069 query interpretation', () => {
  test.each([
    ['fuga', 'plomeria'], ['cañería', 'plomeria'], ['tuberia', 'plomeria'], ['GRIFO', 'plomeria'], ['baño', 'plomeria'], ['agua', 'plomeria'],
    ['cortocircuito', 'electricidad'], ['enchufe', 'electricidad'], ['luz', 'electricidad'], ['cables', 'electricidad'], ['tablero', 'electricidad'],
    ['aire', 'aire-acondicionado'], ['split', 'aire-acondicionado'], ['a/c', 'aire-acondicionado'], ['climatizacion', 'aire-acondicionado'],
    ['llave', 'cerrajeria'], ['cerradura', 'cerrajeria'], ['chapa', 'cerrajeria'], ['candado', 'cerrajeria'],
    ['pintor', 'pintura'], ['paredes', 'pintura'], ['fachada', 'pintura'], ['humedad', 'pintura'],
    ['mueble', 'carpinteria'], ['madera', 'carpinteria'], ['puerta', 'carpinteria'], ['ropero', 'carpinteria'],
    ['pasto', 'jardineria'], ['cesped', 'jardineria'], ['poda', 'jardineria'], ['árboles', 'jardineria'],
    ['aseo', 'limpieza'], ['limpiar', 'limpieza'], ['desinfeccion', 'limpieza'],
    ['techo', 'construccion'], ['ladrillo', 'construccion'], ['cemento', 'construccion'], ['albanil', 'construccion'], ['remodelacion', 'construccion'],
    ['auto', 'mecanica'], ['carro', 'mecanica'], ['motor', 'mecanica'], ['frenos', 'mecanica'],
    ['computadora', 'informatica'], ['pc', 'informatica'], ['laptop', 'informatica'], ['wifi', 'informatica'], ['redes', 'informatica'],
  ])('links «%s» with %s', (query, concept) => {
    expect(interpretSearch(query).concepts[0]?.id).toBe(concept);
  });

  test.each([
    ['plmoria', 'plomeria', 'plomería'], ['electrisista', 'electricidad', 'electricista'],
    ['cerajeria', 'cerrajeria', 'cerrajería'], ['carpinteiro', 'carpinteria', 'carpintero'], ['jardineia', 'jardineria', 'jardinería'],
  ])('corrects «%s»', (query, concept, corrected) => {
    const interpretation = interpretSearch(query);
    expect(interpretation.concepts[0]?.id).toBe(concept);
    expect(interpretation.correctedQuery).toBe(corrected);
  });

  test('prefers the longest known phrase over its separate words', () => {
    expect(interpretSearch('llave de paso').concepts.map((item) => item.id)).toEqual(['plomeria']);
    expect(interpretSearch('luz del auto').concepts.map((item) => item.id)).toEqual(['mecanica']);
    expect(interpretSearch('aire acondicionado').units).toHaveLength(1);
  });

  test('drops courtesy and generic words, unless there is nothing else', () => {
    expect(interpretSearch('Hola, necesito un plomero para mi casa').units.map((unit) => unit.typed)).toEqual(['plomero']);
    expect(interpretSearch('instalar').units.map((unit) => unit.typed)).toEqual(['instalar']);
    expect(interpretSearch('de la').units).toEqual([]);
  });

  test('leaves unknown words alone instead of forcing a trade', () => {
    ['xyzabc', 'zapatos', 'veterinario', 'Miguel'].forEach((query) => {
      expect(interpretSearch(query).concepts).toEqual([]);
      expect(interpretSearch(query).correctedQuery).toBeNull();
    });
  });

  test('every trade is reachable and its own suggestions lead back to it', () => {
    tradeConcepts.forEach((concept) => {
      expect(interpretSearch(concept.label).concepts[0]?.id).toBe(concept.id);
      concept.suggestions.forEach((suggestion) => {
        expect(interpretSearch(suggestion).concepts.map((item) => item.id)).toContain(concept.id);
      });
    });
  });
});

describe('IMP-069 ranking', () => {
  test.each([
    ['plomeria', 'plomeria'], ['electrico', 'electricidad'], ['enchufe', 'electricidad'], ['pasto', 'jardineria'],
    ['humedad', 'pintura'], ['frenos', 'mecanica'], ['ladrillo', 'construccion'], ['ropero', 'carpinteria'], ['plmoria', 'plomeria'],
  ])('«%s» brings %s first', (query, slug) => {
    expect(topCategory(query)).toBe(slug);
  });

  test('orders exact title, then related need, then mention, without unrelated trades', () => {
    const rows = [
      worker('mention', 'limpieza', 'Limpieza final', { service_description: 'Secado después de una fuga.' }),
      ...catalogue,
    ];
    const ranked = search('fuga', rows);
    expect(ranked.map((result) => result.worker_id)).toEqual(['leaks', 'plumber', 'mention']);
    expect(ranked.map((result) => result.match_cue)).toEqual([null, 'Relacionado con «fuga»', 'Menciona «fuga» en su servicio']);
  });

  test('a service that covers more of the request ranks higher', () => {
    expect(ids('electricista equipetrol', [worker('far', 'electricidad', 'Electricista'), ...catalogue])[0]).toBe('electric');
  });

  test('understands a problem described in everyday words', () => {
    expect(search('se rompió el caño').map((result) => result.match_tier)).toEqual([3, 3]);
    expect(topCategory('no hay agua en mi casa')).toBe('plomeria');
    expect(topCategory('me salta la térmica')).toBe('electricidad');
  });

  test('finds workers by name and shows nothing for an unknown word', () => {
    expect(ids('valeria')).toEqual(['plumber']);
    expect(ids('xyzabc')).toEqual([]);
    expect(ids('veterinario')).toEqual([]);
  });

  test('offers a neighbouring trade only when nobody covers the request', () => {
    const nearby = search('aire acondicionado');
    expect(nearby.map((result) => result.worker_id)).toEqual(['electric']);
    expect(nearby[0].match_cue).toBe('Oficio cercano a aire acondicionado');
    const covered = [...catalogue, worker('air', 'electricidad', 'Mantenimiento de aire acondicionado')];
    expect(ids('split', covered)).toEqual(['air']);
  });

  test('keeps one row per worker with the best matching service', () => {
    const rows = [worker('multi', 'electricidad', 'Iluminación'), worker('multi', 'plomeria', 'Destape de cañerías')];
    const ranked = search('cañeria', rows);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].category_slug).toBe('plomeria');
  });

  test('uses distance and then rating to separate equally relevant workers', () => {
    const rows = [
      worker('far', 'plomeria', 'Plomería', { distance_m: 9000 }),
      worker('near', 'plomeria', 'Plomería', { distance_m: 1200 }),
      worker('near-rated', 'plomeria', 'Plomería', { distance_m: 1400 }),
      worker('closest-weak', 'limpieza', 'Lavado', { distance_m: 100, service_description: 'Apoyo en plomería.' }),
    ];
    const ranked = search('plomero', rows).sort(compareRankedResults('default', new Map([['near-rated', { average: 4.9, count: 8 }]])));
    expect(ranked.map((result) => result.worker_id)).toEqual(['near-rated', 'near', 'far', 'closest-weak']);
  });

  test('respects an order chosen by the person', () => {
    const rows = [
      worker('a', 'plomeria', 'Plomería', { distance_m: 5000, years_experience: 20 }),
      worker('b', 'plomeria', 'Sanitarios', { distance_m: 800, years_experience: null }),
    ];
    const interpretation = interpretSearch('plomeria');
    expect(rankSearchResults(interpretation, rows, 'distance')[0].worker_id).toBe('b');
    expect(rankSearchResults(interpretation, rows, 'experience_desc')[0].worker_id).toBe('a');
  });
});

describe('IMP-069 categories and suggestions', () => {
  test('resolves categories, neighbours and trades without their own category', () => {
    const air = interpretSearch('split');
    expect(findSearchCategories(air, categories).primary).toEqual([]);
    expect(findSearchCategories(air, categories).related.map((item) => item.slug)).toEqual(['electricidad']);
    expect(tradeNamesWithoutCategory(air, categories)).toContain('aire acondicionado');
    expect(tradeNamesWithoutCategory(interpretSearch('fuga'), categories)).toEqual([]);
  });

  test('a category created later works by its own name', () => {
    const later = [...categories, { id: 'new', slug: 'costura', name: 'Costura', icon_key: 'x', sort_order: 99 }];
    expect(findSearchCategories(interpretSearch('costuras'), later).primary.map((item) => item.id)).toEqual(['new']);
  });

  test('suggests the category and real needs while typing', () => {
    const labels = suggestSearches('fug', categories).map((item) => item.label);
    expect(suggestSearches('fuga', categories)[0]).toEqual(expect.objectContaining({ kind: 'category', label: 'Plomería' }));
    expect(labels).toContain('Fuga de agua');
    expect(suggestSearches('', categories)).toHaveLength(5);
    expect(suggestSearches('xyzabc', categories)).toEqual([]);
  });
});
