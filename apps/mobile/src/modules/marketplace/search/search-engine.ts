import { genericSearchWords, searchStopwords, tradeConcepts, type TradeConcept } from '@/modules/marketplace/search/trade-lexicon';
import {
  normalizeSearchText,
  splitSearchWords,
  stemSearchWord,
  typoMatch,
  wordMatchQuality,
} from '@/modules/marketplace/search/search-text';
import type { MarketplaceCategory, MarketplaceResult, MarketplaceSort } from '@/modules/marketplace/types';

/**
 * IMP-069 — Marketplace search engine (pure).
 *
 * 1. `interpretSearch` turns free text into units (words or known phrases) linked to trades.
 * 2. `scoreService` rates one service against that interpretation.
 * 3. `rankSearchResults` filters noise, keeps the best service per worker and orders them.
 */

type TermKind = 'name' | 'core' | 'term';
type LexiconEntry = { concept: TradeConcept; kind: TermKind; display: string; words: string[] };
type ConceptLink = { concept: TradeConcept; kind: TermKind; confidence: number };

export type SearchUnit = {
  /** Words exactly as the person meant them, normalized. */
  words: string[];
  /** Text as typed, for the cue shown on each card. */
  typed: string;
  links: ConceptLink[];
  /** Correct spelling when the unit only matched after fixing a typo. */
  correction: string | null;
};

export type SearchInterpretation = {
  raw: string;
  units: SearchUnit[];
  concepts: TradeConcept[];
  /** Query with typos fixed, or null when nothing was corrected. */
  correctedQuery: string | null;
};

const MAX_PHRASE_WORDS = 4;
const MAX_LINKS = 3;
const EDGE_PUNCTUATION = /^[¿?¡!.,;:()«»"'-]+|[¿?¡!.,;:()«»"'-]+$/g;
const KIND_ORDER: Record<TermKind, number> = { name: 0, core: 1, term: 2 };

function meaningfulWords(value: string) {
  return splitSearchWords(value).filter((word) => !searchStopwords.has(word));
}

const phraseKey = (words: string[]) => words.map(stemSearchWord).join(' ');

const lexicon: LexiconEntry[] = tradeConcepts.flatMap((concept) => (
  [['name', concept.names], ['core', concept.core], ['term', concept.terms]] as [TermKind, string[]][]
).flatMap(([kind, values]) => values.map((display) => ({ concept, kind, display, words: meaningfulWords(display) }))));

const entriesByPhrase = new Map<string, LexiconEntry[]>();
lexicon.forEach((entry) => {
  const key = phraseKey(entry.words);
  entriesByPhrase.set(key, [...(entriesByPhrase.get(key) ?? []), entry]);
});
const singleWordEntries = lexicon.filter((entry) => entry.words.length === 1);

function linksFrom(entries: LexiconEntry[], confidence: number): ConceptLink[] {
  const byConcept = new Map<string, ConceptLink>();
  [...entries].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]).forEach(({ concept, kind }) => {
    if (!byConcept.has(concept.id)) byConcept.set(concept.id, { concept, kind, confidence });
  });
  return [...byConcept.values()];
}

/** Unfinished words («plom», «electri») and close relatives of a trade name («eléctrico»). */
function prefixEntries(word: string, minimumTermPrefix: number) {
  const stem = stemSearchWord(word);
  const starts = (entry: LexiconEntry, minimum: number) => (
    (word.length >= minimum && entry.words[0].startsWith(word))
    || (stem.length >= 5 && entry.words[0].startsWith(stem))
  );
  const names = singleWordEntries.filter((entry) => entry.kind === 'name' && starts(entry, 3));
  return names.length ? names : singleWordEntries.filter((entry) => entry.kind !== 'name' && starts(entry, minimumTermPrefix));
}

function misspelledEntries(word: string) {
  let best = Number.POSITIVE_INFINITY;
  let matches: LexiconEntry[] = [];
  singleWordEntries.forEach((entry) => {
    const distance = typoMatch(word, entry.words[0]);
    if (distance === null || distance > best) return;
    if (distance < best) { best = distance; matches = []; }
    matches.push(entry);
  });
  const strongest = Math.min(...matches.map((entry) => KIND_ORDER[entry.kind]));
  return matches.filter((entry) => KIND_ORDER[entry.kind] === strongest);
}

function interpretWord(word: string, typed: string, minimumTermPrefix: number): SearchUnit {
  const unit: SearchUnit = { words: [word], typed, links: [], correction: null };
  // Generic actions («instalar») appear in every trade: match them literally only.
  if (genericSearchWords.has(word)) return unit;
  const prefixed = linksFrom(prefixEntries(word, minimumTermPrefix), 0.97);
  if (prefixed.length > 0) return prefixed.length <= MAX_LINKS ? { ...unit, links: prefixed } : unit;
  const misspelled = misspelledEntries(word);
  const links = linksFrom(misspelled, 0.95);
  if (links.length === 0 || links.length > MAX_LINKS) return unit;
  return { ...unit, links, correction: misspelled[0].display };
}

/** `minimumTermPrefix`: letters needed to complete a need; suggestions use fewer because nothing is searched yet. */
export function interpretSearch(query: string | null | undefined, minimumTermPrefix = 4): SearchInterpretation {
  const raw = (query ?? '').trim();
  const typedByWord = new Map<string, string>();
  raw.split(/\s+/).forEach((piece) => {
    const word = normalizeSearchText(piece);
    if (word) typedByWord.set(word, piece.replace(EDGE_PUNCTUATION, ''));
  });
  const typed = (words: string[]) => words.map((word) => typedByWord.get(word) ?? word).join(' ');
  const words = meaningfulWords(raw);
  const units: SearchUnit[] = [];

  for (let index = 0; index < words.length;) {
    let consumed = 0;
    // Longest known phrase first: «llave de paso» is plumbing, «llave» alone is a locksmith.
    for (let size = Math.min(MAX_PHRASE_WORDS, words.length - index); size > 0; size -= 1) {
      const slice = words.slice(index, index + size);
      const entries = entriesByPhrase.get(phraseKey(slice));
      if (!entries || (size === 1 && genericSearchWords.has(slice[0]))) continue;
      units.push({ words: slice, typed: typed(slice), links: linksFrom(entries, 1), correction: null });
      consumed = size;
      break;
    }
    if (consumed === 0) {
      units.push(interpretWord(words[index], typed([words[index]]), minimumTermPrefix));
      consumed = 1;
    }
    index += consumed;
  }

  // Keep generic words only when there is nothing more specific to look for.
  const isGeneric = (unit: SearchUnit) => unit.links.length === 0 && unit.words.every((word) => genericSearchWords.has(word));
  const specific = units.filter((unit) => !isGeneric(unit));
  const kept = specific.length > 0 ? specific : units;

  const weights = new Map<string, { concept: TradeConcept; weight: number }>();
  kept.forEach((unit) => unit.links.forEach(({ concept, kind, confidence }) => {
    const weight = confidence * (kind === 'name' ? 3 : 2) * unit.words.length;
    weights.set(concept.id, { concept, weight: (weights.get(concept.id)?.weight ?? 0) + weight });
  }));

  return {
    raw,
    units: kept,
    concepts: [...weights.values()].sort((a, b) => b.weight - a.weight).map(({ concept }) => concept),
    correctedQuery: kept.some((unit) => unit.correction)
      ? kept.map((unit) => unit.correction ?? unit.typed).join(' ')
      : null,
  };
}

export type SearchMatch = {
  score: number;
  /** 4 = exact trade or title, 3 = related need, 2 = mentioned, 1 = weak or neighbouring trade. */
  tier: number;
  /** Short explanation for the card; null when the match is self-evident. */
  cue: string | null;
};

type UnitMatch = { score: number; cue: string | null };

const NO_MATCH: UnitMatch = { score: 0, cue: null };
const MINIMUM_SCORE = 20;

/** How well every word of the unit appears in the text (0 when one is missing). */
function textQuality(unit: SearchUnit, words: string[], allowTypos: boolean) {
  let total = 0;
  for (const word of unit.words) {
    const quality = words.reduce((best, candidate) => Math.max(best, wordMatchQuality(word, candidate, allowTypos)), 0);
    if (quality === 0) return 0;
    total += quality;
  }
  return total / unit.words.length;
}

function containsPhrase(text: string[], phrase: string[]) {
  return phrase.length > 0 && ` ${text.map(stemSearchWord).join(' ')} `.includes(` ${phraseKey(phrase)} `);
}

function mentionsTrade(text: string[], concept: TradeConcept, kinds: TermKind[]) {
  return lexicon.some((entry) => entry.concept === concept && kinds.includes(entry.kind) && containsPhrase(text, entry.words));
}

type ServiceText = { title: string[]; category: string[]; description: string[]; bio: string[]; name: string[]; place: string[] };

function serviceText(result: MarketplaceResult): ServiceText {
  return {
    title: splitSearchWords(result.service_title),
    category: splitSearchWords(result.category_name),
    description: splitSearchWords(result.service_description),
    bio: splitSearchWords(result.professional_bio),
    name: splitSearchWords(result.display_name),
    place: splitSearchWords(`${result.public_area_label} ${result.city}`),
  };
}

function scoreUnit(unit: SearchUnit, result: MarketplaceResult, text: ServiceText): UnitMatch {
  let best = NO_MATCH;
  const consider = (score: number, cue: string | null = null) => { if (score > best.score) best = { score, cue }; };
  // A word the lexicon already understood does not need typo guesses against free text.
  const allowTypos = unit.links.length === 0;

  consider(100 * textQuality(unit, text.title, allowTypos));
  consider(100 * textQuality(unit, text.category, allowTypos));

  unit.links.forEach(({ concept, kind, confidence }) => {
    const named = kind === 'name';
    const cue = named ? null : `Relacionado con «${unit.typed}»`;
    if (concept.categorySlugs.includes(result.category_slug)) consider((named ? 90 : 65) * confidence, cue);
    else if (mentionsTrade(text.title, concept, ['name', 'core'])) consider(62 * confidence, cue);
    else if (mentionsTrade(text.description, concept, ['name'])) consider(38 * confidence, cue ?? `Menciona ${concept.label.toLowerCase()} en su servicio`);
    else if (concept.relatedSlugs.includes(result.category_slug)) consider(28 * confidence, `Oficio cercano a ${concept.label.toLowerCase()}`);
  });

  const mentioned = (words: string[]) => textQuality(unit, words, false) >= 0.85;
  if (mentioned(text.name)) consider(45);
  if (mentioned(text.description)) consider(42, `Menciona «${unit.typed}» en su servicio`);
  if (mentioned(text.bio)) consider(32, `Menciona «${unit.typed}» en su presentación`);
  if (mentioned(text.place)) consider(30);
  return best;
}

function tierFor(score: number) {
  if (score >= 85) return 4;
  if (score >= 60) return 3;
  return score >= 36 ? 2 : 1;
}

export function scoreService(interpretation: SearchInterpretation, result: MarketplaceResult): SearchMatch | null {
  const { units } = interpretation;
  if (units.length === 0) return null;
  const text = serviceText(result);
  const matches = units.map((unit) => scoreUnit(unit, result, text));
  let score = matches.reduce((total, match) => total + match.score, 0) / units.length;
  if (units.length > 1 && matches.every((match) => match.score > 0)) score += 10;
  if (score < MINIMUM_SCORE) return null;
  const tier = tierFor(score);
  // Exactness only separates results inside a tier.
  const query = meaningfulWords(interpretation.raw);
  if (phraseKey(text.title) === phraseKey(query)) score += 25;
  else if (containsPhrase(text.title, query)) score += 15;
  const strongest = matches.reduce((top, match) => (match.score > top.score ? match : top), NO_MATCH);
  return { score, tier, cue: strongest.cue };
}

export type RankedSearchResult = MarketplaceResult & { match_score: number; match_tier: number; match_cue: string | null };
export type SearchRating = { average: number; count: number };

/** Private bases are only known approximately, so nearby distances count as equal. */
const DISTANCE_STEP_M = 500;

function compareNullable(left: number | null, right: number | null, direction: 1 | -1) {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return (left - right) * direction;
}

const distanceStep = (result: MarketplaceResult) => (
  result.distance_m === null ? null : Math.floor(result.distance_m / DISTANCE_STEP_M)
);

export function compareRankedResults(sort: MarketplaceSort, ratings: ReadonlyMap<string, SearchRating> = new Map()) {
  return (left: RankedSearchResult, right: RankedSearchResult) => {
    const chosen = sort === 'distance' ? compareNullable(left.distance_m, right.distance_m, 1)
      : sort === 'experience_desc' ? compareNullable(left.years_experience, right.years_experience, -1)
        : sort === 'price_asc' ? compareNullable(left.price_bob, right.price_bob, 1)
          : 0;
    return chosen
      || right.match_tier - left.match_tier
      || compareNullable(distanceStep(left), distanceStep(right), 1)
      || right.match_score - left.match_score
      || compareNullable(ratings.get(left.worker_id)?.average ?? null, ratings.get(right.worker_id)?.average ?? null, -1)
      || compareNullable(left.years_experience, right.years_experience, -1)
      || left.worker_id.localeCompare(right.worker_id);
  };
}

export function rankSearchResults(
  interpretation: SearchInterpretation,
  candidates: MarketplaceResult[],
  sort: MarketplaceSort = 'default',
): RankedSearchResult[] {
  // Words that neither the vocabulary nor any service knows («se rompió el caño») must not dilute the rest.
  const texts = candidates.map((candidate) => ({ candidate, text: serviceText(candidate) }));
  const units = interpretation.units.filter((unit) => (
    unit.links.length > 0 || texts.some(({ candidate, text }) => scoreUnit(unit, candidate, text).score > 0)
  ));
  const informative = { ...interpretation, units };
  const bestByWorker = new Map<string, RankedSearchResult>();
  candidates.forEach((candidate) => {
    const match = scoreService(informative, candidate);
    if (!match) return;
    const current = bestByWorker.get(candidate.worker_id);
    if (current && current.match_score >= match.score) return;
    bestByWorker.set(candidate.worker_id, {
      ...candidate, match_score: match.score, match_tier: match.tier, match_cue: match.cue,
    });
  });
  const ranked = [...bestByWorker.values()];
  // Weak neighbours only help when nobody offers what was asked for.
  const hasStrong = ranked.some((result) => result.match_tier >= 3);
  return ranked
    .filter((result) => !hasStrong || result.match_tier >= 2)
    .sort(compareRankedResults(sort));
}

export function findSearchCategories(interpretation: SearchInterpretation, categories: MarketplaceCategory[]) {
  const pick = (slugs: string[]) => categories.filter((category) => slugs.includes(category.slug));
  const primary = new Map<string, MarketplaceCategory>();
  interpretation.concepts.forEach((concept) => pick(concept.categorySlugs).forEach((item) => primary.set(item.id, item)));
  // Categories without vocabulary (added later in the admin panel) still match by their own name.
  categories.forEach((category) => {
    const words = splitSearchWords(category.name);
    if (interpretation.units.some((unit) => textQuality(unit, words, unit.links.length === 0) >= 0.75)) primary.set(category.id, category);
  });
  const related = new Map<string, MarketplaceCategory>();
  interpretation.concepts.forEach((concept) => pick(concept.relatedSlugs).forEach((item) => {
    if (!primary.has(item.id)) related.set(item.id, item);
  }));
  return { primary: [...primary.values()], related: [...related.values()] };
}

/** Trade names worth sending to the text search when the trade has no category of its own. */
export function tradeNamesWithoutCategory(interpretation: SearchInterpretation, categories: MarketplaceCategory[]) {
  return interpretation.concepts
    .filter((concept) => !categories.some((category) => concept.categorySlugs.includes(category.slug)))
    .flatMap((concept) => concept.names.slice(0, 2));
}

export type SearchSuggestion =
  | { key: string; kind: 'category'; label: string; categoryId: string }
  | { key: string; kind: 'query'; label: string };

const starterSuggestions = ['plomeria', 'electricidad', 'pintura', 'carpinteria', 'limpieza']
  .flatMap((id) => tradeConcepts.find((concept) => concept.id === id)?.suggestions.slice(0, 1) ?? []);

/** Suggestions while typing; with an empty field, a few example needs. */
export function suggestSearches(value: string, categories: MarketplaceCategory[], limit = 5): SearchSuggestion[] {
  const asQuery = (label: string): SearchSuggestion => ({ key: `query:${label}`, kind: 'query', label });
  if (!normalizeSearchText(value)) return starterSuggestions.slice(0, limit).map(asQuery);
  const interpretation = interpretSearch(value, 3);
  const typed = phraseKey(meaningfulWords(value));
  const { primary } = findSearchCategories(interpretation, categories);
  const examples = interpretation.concepts.flatMap((concept) => concept.suggestions);
  // Examples that contain what was typed go first.
  const closeness = (label: string) => (interpretation.units.some((unit) => textQuality(unit, splitSearchWords(label), false) > 0) ? 0 : 1);
  return [
    ...primary.slice(0, 2).map((category): SearchSuggestion => ({
      key: `category:${category.id}`, kind: 'category', label: category.name, categoryId: category.id,
    })),
    ...examples
      .filter((label) => phraseKey(meaningfulWords(label)) !== typed)
      .sort((a, b) => closeness(a) - closeness(b))
      .map(asQuery),
  ].slice(0, limit);
}
