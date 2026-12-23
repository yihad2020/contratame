/**
 * IMP-069 — Text primitives for the marketplace search engine.
 * Pure functions: no React, no network, no category knowledge.
 */

const COMBINING_MARKS = /[\u0300-\u036f]/g;

/** Lowercase, accent-free (ñ → n) and punctuation-free text with single spaces. */
export function normalizeSearchText(value: string | null | undefined) {
  return (value ?? '')
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(/\ba\s*\/\s*c\b/g, 'ac')
    .replace(/\bwi[\s-]+fi\b/g, 'wifi')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function splitSearchWords(value: string | null | undefined) {
  const clean = normalizeSearchText(value);
  return clean ? clean.split(' ') : [];
}

/** Light Spanish stem: joins singular/plural and gender (llaves/llave, eléctrica/eléctrico). */
export function stemSearchWord(word: string) {
  let stem = word;
  if (stem.length > 3 && stem.endsWith('s')) stem = stem.slice(0, -1);
  if (stem.length > 4 && /[aeo]$/.test(stem)) stem = stem.slice(0, -1);
  return stem;
}

/** Typos allowed for a word. Short words get none, so «luz» never becomes «cruz». */
export function allowedTypos(length: number) {
  if (length < 5) return 0;
  return length < 7 ? 1 : 2;
}

/** Edit distance counting a swap of neighbours as one typo; returns limit + 1 when it is exceeded. */
export function typoDistance(left: string, right: string, limit: number) {
  if (Math.abs(left.length - right.length) > limit) return limit + 1;
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    let rowMinimum = row;
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      let value = Math.min(previous[column] + 1, current[column - 1] + 1, previous[column - 1] + cost);
      if (row > 1 && column > 1 && left[row - 1] === right[column - 2] && left[row - 2] === right[column - 1]) {
        value = Math.min(value, beforePrevious[column - 2] + 1);
      }
      current.push(value);
      rowMinimum = Math.min(rowMinimum, value);
    }
    if (rowMinimum > limit) return limit + 1;
    beforePrevious = previous;
    previous = current;
  }
  return previous[right.length];
}

/** Typos between two words, or null when they are not plausibly the same word. */
export function typoMatch(query: string, word: string) {
  const limit = allowedTypos(Math.min(query.length, word.length));
  if (limit === 0 || query[0] !== word[0]) return null;
  const distance = typoDistance(query, word, limit);
  return distance <= limit ? distance : null;
}

/** 1 = same word, 0 = unrelated. Prefix, partial and (optionally) misspelled words sit in between. */
export function wordMatchQuality(query: string, word: string, allowTypos = false) {
  if (query === word) return 1;
  const queryStem = stemSearchWord(query);
  if (queryStem === stemSearchWord(word)) return 1;
  if (query.length >= 3 && word.startsWith(query)) return 0.9;
  if (queryStem.length >= 5 && word.startsWith(queryStem)) return 0.9;
  if (allowTypos && typoMatch(query, word) !== null) return 0.75;
  if (query.length >= 4 && word.includes(query)) return 0.6;
  return 0;
}
