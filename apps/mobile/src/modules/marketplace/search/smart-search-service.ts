import { searchMarketplaceRows, withWorkerVerifications } from '@/modules/marketplace/marketplace-service';
import {
  compareRankedResults,
  findSearchCategories,
  interpretSearch,
  rankSearchResults,
  tradeNamesWithoutCategory,
  type SearchInterpretation,
} from '@/modules/marketplace/search/search-engine';
import { effectiveMarketplaceSort } from '@/modules/marketplace/search-radius';
import type { MarketplaceCategory, MarketplaceFilters, MarketplaceResult } from '@/modules/marketplace/types';
import { loadWorkerRatings } from '@/modules/marketplace/worker-ratings';

/** Largest page allowed by `search_marketplace_workers`. */
const SOURCE_PAGE_SIZE = 20;
const FOCUSED_PAGES = 5;
const GENERAL_PAGES = 3;
const MAX_TEXT_SOURCES = 5;
const MAX_CATEGORY_SOURCES = 3;
const RATED_RESULTS = 20;
const RATINGS_WAIT_MS = 1200;

export type SmartSearchOutcome = {
  results: MarketplaceResult[];
  interpretation: SearchInterpretation;
  /** True when a source had more rows than the ones ranked here. */
  partial: boolean;
};

async function collectRows(filters: MarketplaceFilters, maxPages: number) {
  const first = await searchMarketplaceRows(filters, 0, SOURCE_PAGE_SIZE);
  const total = first[0]?.total_count ?? 0;
  const pages = Math.min(maxPages, Math.ceil(total / SOURCE_PAGE_SIZE));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => (
    searchMarketplaceRows(filters, (index + 1) * SOURCE_PAGE_SIZE, SOURCE_PAGE_SIZE)
  )));
  return { rows: [...first, ...rest.flat()], truncated: total > maxPages * SOURCE_PAGE_SIZE };
}

/**
 * IMP-069 — Hybrid search over the existing RPC (no contract changes).
 * The server keeps enforcing eligibility, privacy, radius and every filter; the app asks for
 * the categories and words behind the query and ranks what comes back.
 */
export async function searchMarketplaceSmart(
  filters: MarketplaceFilters,
  categories: MarketplaceCategory[],
): Promise<SmartSearchOutcome> {
  const interpretation = interpretSearch(filters.query);
  const { primary, related } = findSearchCategories(interpretation, categories);
  // The RPC returns one service per worker, so each source must be asked separately.
  const base: MarketplaceFilters = { ...filters, query: null, sort: effectiveMarketplaceSort({ ...filters, query: null }) };

  const categorySources = filters.categoryId
    ? []
    : [...primary, ...(primary.length === 0 ? related : [])].slice(0, MAX_CATEGORY_SOURCES);
  const textSources = [...new Set([
    interpretation.raw,
    ...interpretation.units.map((unit) => unit.typed),
    ...tradeNamesWithoutCategory(interpretation, categories),
  ])].filter((text) => text.length >= 3).slice(0, MAX_TEXT_SOURCES);

  const focused = [
    ...categorySources.map((category) => collectRows({ ...base, categoryId: category.id }, FOCUSED_PAGES)),
    ...textSources.map((query) => collectRows({ ...base, query }, FOCUSED_PAGES)),
  ];
  // General sample: finds accents, typos and worker names the server text filter cannot match.
  const settled = await Promise.allSettled([...focused, collectRows(base, GENERAL_PAGES)]);
  const completed = settled.flatMap((source) => (source.status === 'fulfilled' ? [source.value] : []));
  if (completed.length === 0) throw (settled[0] as PromiseRejectedResult).reason;

  const ranked = rankSearchResults(interpretation, completed.flatMap((source) => source.rows), filters.sort);
  const ratings = await Promise.race([
    loadWorkerRatings(ranked.slice(0, RATED_RESULTS).map((result) => result.worker_id)),
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), RATINGS_WAIT_MS)),
  ]);
  if (ratings) ranked.sort(compareRankedResults(filters.sort, ratings));

  const verified = await withWorkerVerifications(ranked);
  return {
    results: verified.map((result) => ({ ...result, total_count: ranked.length })),
    interpretation,
    partial: settled.slice(0, focused.length).some((source) => source.status === 'rejected' || source.value.truncated),
  };
}
