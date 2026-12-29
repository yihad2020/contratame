import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { deviceLocationMessage } from '@/lib/device-location';
import { useWorkerAvatarPaths } from '@/modules/avatar/use-worker-avatars';
import { useWorkerFavorites } from '@/modules/favorite/use-worker-favorites';
import { CategoryBannerCarousel, hasMarketplaceCategoryBanner } from '@/modules/marketplace/components/CategoryBannerCarousel';
import { MarketplaceFilters } from '@/modules/marketplace/components/MarketplaceFilters';
import {
  MatchmakingLoadingScreen,
  waitForMatchmakingMinimum,
} from '@/modules/marketplace/components/MatchmakingLoadingScreen';
import { MarketplaceResultCard } from '@/modules/marketplace/components/MarketplaceResultCard';
import { MarketplaceWorkerMap } from '@/modules/marketplace/components/MarketplaceWorkerMap';
import { SearchRadiusSelector } from '@/modules/marketplace/components/SearchRadiusSelector';
import { CategoryChips, SearchSuggestionList } from '@/modules/marketplace/components/SearchSuggestions';
import { readGrantedLocation, requestCustomerLocation } from '@/modules/marketplace/customer-location';
import { marketplaceFailureMessage } from '@/modules/marketplace/marketplace-errors';
import {
  loadMarketplaceCategories,
  MARKETPLACE_PAGE_SIZE,
  searchMarketplace,
} from '@/modules/marketplace/marketplace-service';
import {
  findSearchCategories,
  suggestSearches,
  type SearchInterpretation,
  type SearchSuggestion,
} from '@/modules/marketplace/search/search-engine';
import { searchMarketplaceSmart } from '@/modules/marketplace/search/smart-search-service';
import {
  effectiveMarketplaceSort,
  nextSearchRadius,
  widenRadiusLabel,
  type SearchRadiusKm,
} from '@/modules/marketplace/search-radius';
import type {
  MarketplaceCategory,
  MarketplaceFilterDraft,
  MarketplaceFilters as AppliedFilters,
  MarketplaceResult,
} from '@/modules/marketplace/types';
import {
  emptyMarketplaceDraft,
  mergeMarketplaceResults,
  validateMarketplaceFilters,
  withoutMarketplaceDraftLocation,
} from '@/modules/marketplace/validation';
import { useMarketplaceMapPoints } from '@/modules/marketplace/use-marketplace-map-points';
import { useWorkerRatings } from '@/modules/marketplace/worker-ratings';
import { useWorkerSummaries } from '@/modules/worker-summary/use-worker-summaries';
import { useOwnWorkerId } from '@/modules/worker/own-worker';

const initialFilterCheck = validateMarketplaceFilters(emptyMarketplaceDraft);
if (!initialFilterCheck.ok) throw new Error('Invalid default marketplace filters');
const initialFilters = initialFilterCheck.value;

type ExploreParams = { q?: string; category?: string; focus?: string };
type TextSearch = { interpretation: SearchInterpretation; ranked: MarketplaceResult[]; partial: boolean };

export function ExploreScreen() {
  const params = useLocalSearchParams<ExploreParams>();
  const [entry] = useState({
    query: typeof params.q === 'string' ? params.q : '',
    categorySlug: typeof params.category === 'string' ? params.category : '',
    focus: params.focus === '1',
  });
  const [draft, setDraft] = useState<MarketplaceFilterDraft>({ ...emptyMarketplaceDraft, query: entry.query });
  const draftRef = useRef(draft);
  const [applied, setApplied] = useState<AppliedFilters>(initialFilters);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const categoriesTaskRef = useRef<Promise<MarketplaceCategory[]> | null>(null);
  const [results, setResults] = useState<MarketplaceResult[]>([]);
  /** Interpretation and full ranking of the current text search; null while browsing. */
  const [textSearch, setTextSearch] = useState<TextSearch | null>(null);
  const workerIds = results.map((result) => result.worker_id);
  const avatarPaths = useWorkerAvatarPaths(workerIds);
  const mapPoints = useMarketplaceMapPoints(workerIds);
  const ratings = useWorkerRatings(workerIds);
  const summaries = useWorkerSummaries(workerIds);
  const favorites = useWorkerFavorites(workerIds);
  const ownWorkerId = useOwnWorkerId();
  const [totalCount, setTotalCount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pageFailure, setPageFailure] = useState<string | null>(null);
  const [categoryFailure, setCategoryFailure] = useState<string | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [locating, setLocating] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [matchmakingVisible, setMatchmakingVisible] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const requestRef = useRef(0);
  const locatingRef = useRef(false);

  const commitDraft = useCallback((next: MarketplaceFilterDraft) => {
    draftRef.current = next;
    setDraft(next);
  }, []);

  /** Resolves with the number of matches, or null when it failed or a newer search replaced it. */
  const loadPage = useCallback(async (
    filters: AppliedFilters,
    offset: number,
    reset: boolean,
    showMatchmaking = false,
  ): Promise<number | null> => {
    const request = ++requestRef.current;
    const matchmakingStartedAt = showMatchmaking ? Date.now() : null;
    if (reset) {
      setLoading(true);
      setLoadingPage(false);
      setFailure(null);
      setPageFailure(null);
      setMatchmakingVisible(showMatchmaking);
    }
    else { setLoadingPage(true); setPageFailure(null); }
    try {
      if (filters.query) {
        const known = await categoriesTaskRef.current?.catch(() => []) ?? [];
        const outcome = await searchMarketplaceSmart(filters, known);
        if (request !== requestRef.current) return null;
        setTextSearch({ interpretation: outcome.interpretation, ranked: outcome.results, partial: outcome.partial });
        setResults(outcome.results.slice(0, MARKETPLACE_PAGE_SIZE));
        setTotalCount(outcome.results.length);
        return outcome.results.length;
      }
      const next = await searchMarketplace({ ...filters, sort: effectiveMarketplaceSort(filters) }, offset);
      if (request !== requestRef.current) return null;
      setTextSearch(null);
      setResults((current) => reset ? next : mergeMarketplaceResults(current, next));
      setTotalCount((current) => next[0]?.total_count ?? (reset ? 0 : current));
      return next[0]?.total_count ?? 0;
    } catch (cause) {
      if (request !== requestRef.current) return null;
      const message = marketplaceFailureMessage(cause, 'No pudimos buscar trabajadores. Inténtalo nuevamente.', 'search');
      if (reset) setFailure(message); else setPageFailure(message);
      return null;
    } finally {
      if (request === requestRef.current) {
        if (reset) {
          if (matchmakingStartedAt !== null) await waitForMatchmakingMinimum(matchmakingStartedAt);
          if (request === requestRef.current) {
            setMatchmakingVisible(false);
            setLoading(false);
            setLoadedOnce(true);
          }
        } else setLoadingPage(false);
      }
    }
  }, []);

  useEffect(() => {
    const request = ++requestRef.current;
    const categoriesTask = loadMarketplaceCategories();
    categoriesTaskRef.current = categoriesTask;
    void categoriesTask
      .then(setCategories)
      .catch((cause) => setCategoryFailure(marketplaceFailureMessage(cause, 'No pudimos cargar las categorías. Puedes seguir buscando por texto.', 'load categories')));

    async function start() {
      const [location, known] = await Promise.all([
        readGrantedLocation(),
        entry.categorySlug ? categoriesTask.catch(() => []) : [],
      ]);
      // The person already searched while we were getting ready.
      if (request !== requestRef.current) return;
      const next = {
        ...draftRef.current,
        categoryId: known.find((category) => category.slug === entry.categorySlug)?.id ?? '',
        location,
      };
      const checked = validateMarketplaceFilters({ ...next, query: entry.query });
      if (!checked.ok) { setLoading(false); return; }
      commitDraft(next);
      setApplied(checked.value);
      const found = await loadPage(checked.value, 0, true);
      if (!location || found !== 0) return;
      // Location was read silently, so it must never leave Explorar empty.
      const withoutLocation = { ...checked.value, location: null };
      commitDraft(withoutMarketplaceDraftLocation(draftRef.current));
      setApplied(withoutLocation);
      if (await loadPage(withoutLocation, 0, true)) {
        setLocationNotice('Todavía no hay trabajadores que atiendan tu ubicación actual. Te mostramos los de otras zonas.');
      }
    }
    void start();
  }, [commitDraft, entry, loadPage]);

  function runSearch(next: MarketplaceFilterDraft, showMatchmaking = false) {
    commitDraft(next);
    const checked = validateMarketplaceFilters(next);
    if (!checked.ok) { setErrors(checked.errors); return; }
    setErrors({});
    setApplied(checked.value);
    setFiltersVisible(false);
    void loadPage(checked.value, 0, true, showMatchmaking);
  }

  function closeSearchField() {
    Keyboard.dismiss();
    setSearchFocused(false);
  }

  function submitSearch() {
    closeSearchField();
    runSearch(draftRef.current);
  }

  function openSuggestion(suggestion: SearchSuggestion) {
    closeSearchField();
    // A new text search looks everywhere; a category suggestion replaces the text.
    runSearch(suggestion.kind === 'category'
      ? { ...draftRef.current, query: '', categoryId: suggestion.categoryId }
      : { ...draftRef.current, query: suggestion.label, categoryId: '' });
  }

  function openCategory(categoryId: string) {
    runSearch({ ...draftRef.current, query: '', categoryId });
  }

  function clearQuery() {
    const next = { ...draftRef.current, query: '' };
    if (applied.query) runSearch(next); else commitDraft(next);
  }

  function clearFilters() {
    runSearch({ ...emptyMarketplaceDraft, location: draftRef.current.location });
  }

  function selectCategory(categoryId: string) {
    const current = draftRef.current;
    runSearch({ ...current, categoryId: current.categoryId === categoryId ? '' : categoryId });
  }

  async function locateCustomer(radiusKm?: SearchRadiusKm) {
    if (locatingRef.current) return;
    locatingRef.current = true;
    setLocating(true);
    setLocationNotice(null);
    const outcome = await requestCustomerLocation();
    locatingRef.current = false;
    setLocating(false);
    const current = draftRef.current;
    if (outcome.ok) {
      runSearch({
        ...current,
        location: outcome.coordinate,
        radiusKm: radiusKm === undefined ? current.radiusKm : String(radiusKm ?? ''),
      });
      return;
    }
    const hadLocation = current.location !== null;
    if (outcome.reason === 'denied') {
      const next = withoutMarketplaceDraftLocation(current);
      if (hadLocation) runSearch(next); else commitDraft(next);
    }
    setLocationNotice(`${deviceLocationMessage(outcome.reason)} ${hadLocation && outcome.reason !== 'denied'
      ? 'Mientras tanto usamos tu ubicación anterior.' : 'Puedes seguir explorando normalmente.'}`);
  }

  function changeRadius(radiusKm: SearchRadiusKm) {
    if (!draftRef.current.location) { void locateCustomer(radiusKm); return; }
    runSearch({ ...draftRef.current, radiusKm: String(radiusKm ?? '') });
  }

  function loadMore() {
    if (textSearch) {
      setResults(textSearch.ranked.slice(0, results.length + MARKETPLACE_PAGE_SIZE));
      return;
    }
    void loadPage(applied, results.length, false);
  }

  const openWorker = (workerId: string) => router.push({ pathname: '/(app)/worker/[workerId]', params: { workerId } } as never);
  const hasMore = results.length < totalCount;
  const selectedCategory = categories.find((category) => category.id === applied.categoryId) ?? null;
  const radiusKm: SearchRadiusKm = applied.radiusM === null ? null : applied.radiusM / 1000;
  const widerRadius = nextSearchRadius(radiusKm);
  const suggestions = searchFocused ? suggestSearches(draft.query, categories) : [];
  const related = textSearch ? findSearchCategories(textSearch.interpretation, categories) : null;
  const relatedCategories = related
    ? [...related.primary, ...related.related].filter((category) => category.id !== applied.categoryId).slice(0, 4)
    : [];
  const nearestFirst = applied.location !== null && (applied.sort === 'default' || applied.sort === 'distance');
  const isEmpty = !loading && !failure && results.length === 0;
  const resultsTitle = textSearch
    ? `Resultados para «${textSearch.interpretation.correctedQuery ?? textSearch.interpretation.raw}»`
    : selectedCategory ? `Trabajadores de ${selectedCategory.name}` : 'Trabajadores';
  const countText = [
    `${totalCount}${textSearch?.partial ? '+' : ''} resultado${totalCount === 1 ? '' : 's'}${radiusKm === null ? '' : ` a menos de ${radiusKm} km`}`,
    nearestFirst && totalCount > 1 ? (textSearch && applied.sort === 'default' ? 'mejor coincidencia y cercanía' : 'más cercanos primero') : null,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <MatchmakingLoadingScreen
        categoryName={selectedCategory?.name ?? null}
        filters={applied}
        visible={matchmakingVisible}
      />
      <Screen
        contentStyle={styles.screen}
        footer={<MarketplaceNav active="explore" />}
        header={<MarketplaceHeader action={{ label: 'Abrir favoritos', icon: 'heartOutline', onPress: () => router.push('/(app)/favorites' as never) }} brand title="Explorar" subtitle="Trabajadores aprobados cerca de ti" />}
      >
      <View style={styles.searchBlock}>
        <View style={styles.searchRow}>
          <View style={[styles.searchShell, searchFocused && styles.searchFocused, errors.query && styles.searchError]}>
            <AppIcon name="search" color={colors.textSecondary} size={sizing.iconMd} />
            <TextInput
              accessibilityLabel="Buscar oficios o servicios"
              autoCorrect={false}
              autoFocus={entry.focus}
              onBlur={() => setSearchFocused(false)}
              onChangeText={(query) => {
                commitDraft({ ...draftRef.current, query });
                setSearchFocused(true);
                setErrors((current) => {
                  const next = { ...current };
                  delete next.query;
                  return next;
                });
              }}
              onFocus={() => setSearchFocused(true)}
              onSubmitEditing={submitSearch}
              placeholder="¿Qué necesitas resolver?"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              style={styles.searchInput}
              value={draft.query}
            />
            {draft.query ? (
              <Pressable accessibilityLabel="Borrar búsqueda" accessibilityRole="button" hitSlop={8} onPress={clearQuery} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
                <AppIcon name="close" color={colors.textSecondary} size={sizing.iconSm} />
              </Pressable>
            ) : null}
          </View>
          <Pressable accessibilityLabel="Abrir filtros" accessibilityRole="button" onPress={() => setFiltersVisible(true)} style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
            <AppIcon name="filter" color={colors.white} size={sizing.iconMd} />
          </Pressable>
        </View>
        {errors.query ? <Text style={styles.errorText}>{errors.query}</Text> : null}
        <SearchSuggestionList onSelect={openSuggestion} suggestions={suggestions} title={draft.query.trim() ? null : 'Puedes buscar por lo que necesitas'} />
      </View>
      <View style={styles.quickActions}>
        <View style={styles.quickAction}><AppButton label="Buscar" icon="search" loading={loading && results.length > 0} onPress={submitSearch} /></View>
        <View style={styles.quickAction}><AppButton accessibilityLabel={draft.location ? 'Actualizar mi ubicación' : undefined} label={draft.location ? 'Ubicación' : 'Cerca de mí'} icon="location" variant="secondary" loading={locating} onPress={() => void locateCustomer()} /></View>
      </View>
      {locationNotice ? <FeedbackMessage tone="info">{locationNotice}</FeedbackMessage> : null}
      {errors.radius ? <Text style={styles.errorText}>{errors.radius}</Text> : null}
      {categoryFailure ? <ErrorMessage>{categoryFailure}</ErrorMessage> : null}
      {applied.query ? null : (
        <View style={styles.categories}>
          <Text style={styles.sectionTitle}>Categorías</Text>
          <CategoryBannerCarousel categories={categories.filter(hasMarketplaceCategoryBanner)} selectedCategoryId={draft.categoryId} onSelect={selectCategory} />
        </View>
      )}
      <MarketplaceFilters draft={draft} errors={errors} busy={loading} visible={filtersVisible} onChange={commitDraft} onApply={() => runSearch(draftRef.current, true)} onClear={clearFilters} onClose={() => setFiltersVisible(false)} />
      <SearchRadiusSelector disabled={locating} hasLocation={applied.location !== null} onChange={changeRadius} radiusKm={radiusKm} />
      {loadedOnce && (results.length > 0 || applied.location) ? (
        <MarketplaceWorkerMap
          avatarPaths={avatarPaths}
          busy={loading || loadingPage}
          compact={applied.query !== null}
          failure={failure}
          locating={locating}
          onLoadMore={hasMore ? loadMore : undefined}
          onLocate={() => void locateCustomer()}
          onOpen={openWorker}
          onRadiusChange={changeRadius}
          points={mapPoints}
          radiusKm={radiusKm}
          results={results}
          totalCount={totalCount}
          userLocation={applied.location}
        />
      ) : null}
      <View style={styles.resultsHeader}>
        <View style={styles.resultsCopy}>
          <Text style={textSearch ? styles.searchTitle : styles.sectionTitle}>{resultsTitle}</Text>
          {!loading && !failure ? <Text style={styles.resultCount}>{countText}</Text> : null}
          {textSearch?.interpretation.correctedQuery ? <Text style={styles.resultCount}>Escribiste «{textSearch.interpretation.raw}»</Text> : null}
        </View>
        <Pressable accessibilityLabel="Actualizar resultados" accessibilityRole="button" onPress={() => void loadPage(applied, 0, true)} style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}><AppIcon name="refresh" color={colors.primary} size={sizing.iconMd} /></Pressable>
      </View>
      {applied.query && selectedCategory ? (
        <Pressable accessibilityLabel={`Quitar filtro ${selectedCategory.name}`} accessibilityRole="button" onPress={() => runSearch({ ...draftRef.current, categoryId: '' })} style={({ pressed }) => [styles.activeFilter, pressed && styles.pressed]}>
          <Text style={styles.activeFilterLabel}>Solo en {selectedCategory.name}</Text>
          <AppIcon name="close" color={colors.primary} size={sizing.iconSm} />
        </Pressable>
      ) : null}
      {textSearch && !isEmpty ? <CategoryChips categories={relatedCategories} label="Ver toda la categoría" onSelect={openCategory} /> : null}
      {loading && results.length === 0 && !matchmakingVisible ? (
        <View accessibilityLiveRegion="polite" style={styles.searching}><ActivityIndicator color={colors.primary} /><Text style={styles.emptyCopy}>Buscando trabajadores…</Text></View>
      ) : null}
      {failure ? <View style={styles.state}><ErrorMessage>{failure}</ErrorMessage><AppButton label="Reintentar" onPress={() => void loadPage(applied, 0, true)} /></View> : null}
      {isEmpty ? (
        <EmptyResults
          hasOtherFilters={hasOtherFilters(applied)}
          inCategory={selectedCategory?.name ?? null}
          onAllCategories={() => runSearch({ ...draftRef.current, categoryId: '' })}
          onClear={clearFilters}
          onWiden={widerRadius === undefined ? null : { label: widenRadiusLabel(widerRadius), run: () => changeRadius(widerRadius) }}
          onWithoutLocation={applied.location ? () => runSearch(withoutMarketplaceDraftLocation(draftRef.current)) : null}
          query={applied.query}
          radiusKm={radiusKm}
        >
          {applied.query ? (
            <CategoryChips
              categories={relatedCategories.length > 0 ? relatedCategories : categories.slice(0, 4)}
              label={relatedCategories.length > 0 ? 'Categorías relacionadas' : 'También puedes explorar'}
              onSelect={openCategory}
            />
          ) : null}
        </EmptyResults>
      ) : null}
      <View style={styles.resultList}>
        {results.map((result) => (
          <MarketplaceResultCard
            avatarPath={avatarPaths[result.worker_id]}
            isFavorite={result.worker_id === ownWorkerId ? undefined : favorites.states.get(result.worker_id)}
            key={result.worker_id}
            onOpen={() => openWorker(result.worker_id)}
            onToggleFavorite={(wasFavorite) => void favorites.toggle(result.worker_id, wasFavorite)}
            rating={ratings.get(result.worker_id) ?? null}
            result={result}
            summary={summaries.get(result.worker_id)}
          />
        ))}
      </View>
      {pageFailure ? <View style={styles.state}><ErrorMessage>{pageFailure}</ErrorMessage><AppButton label="Reintentar página" variant="secondary" onPress={loadMore} /></View> : null}
      {hasMore ? <AppButton label="Cargar más" variant="secondary" loading={loadingPage} onPress={loadMore} /> : null}
      </Screen>
    </>
  );
}

function hasOtherFilters(filters: AppliedFilters) {
  return Boolean(filters.categoryId || filters.city || filters.department || filters.pricingType)
    || filters.minPriceBob !== null || filters.maxPriceBob !== null
    || filters.minYearsExperience !== null || filters.availabilityDay !== null;
}

/** Explains the most likely reason for an empty list and offers the action that fixes it. */
function EmptyResults({ children, hasOtherFilters: filtered, inCategory, onAllCategories, onClear, onWiden, onWithoutLocation, query, radiusKm }: {
  children?: ReactNode;
  hasOtherFilters: boolean;
  inCategory: string | null;
  onAllCategories: () => void;
  onClear: () => void;
  onWiden: { label: string; run: () => void } | null;
  onWithoutLocation: (() => void) | null;
  query: string | null;
  radiusKm: SearchRadiusKm;
}) {
  const subject = query ? ` para «${query}»` : '';
  const title = radiusKm !== null
    ? `No hay trabajadores${subject} a menos de ${radiusKm} km.`
    : query ? `No encontramos trabajadores${subject}${inCategory ? ` en ${inCategory}` : ''}.`
      : filtered || !onWithoutLocation ? 'No encontramos trabajadores con estos filtros.'
        : 'Ningún trabajador atiende tu ubicación actual.';
  const copy = radiusKm !== null ? 'Amplía el radio para ver a los siguientes más cercanos.'
    : query ? 'Prueba con el nombre del oficio o describe el problema con otras palabras.'
      : filtered ? 'Prueba otra categoría, zona o rango de precio.'
        : 'Puedes ver a los trabajadores de otras zonas.';
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
      {onWiden ? <AppButton label={onWiden.label} onPress={onWiden.run} /> : null}
      {query && inCategory ? <AppButton label="Buscar en todas las categorías" onPress={onAllCategories} variant={onWiden ? 'secondary' : 'primary'} /> : null}
      {children}
      {onWithoutLocation && !onWiden ? <AppButton label="Ver sin limitar por ubicación" onPress={onWithoutLocation} variant="secondary" /> : null}
      {filtered ? <AppButton label="Limpiar filtros" onPress={onClear} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  searchBlock: { gap: spacing.sm },
  searchRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  searchShell: { flex: 1, minHeight: sizing.inputHeight, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.lg },
  searchFocused: { borderColor: colors.primary },
  searchError: { borderColor: colors.danger },
  searchInput: { flex: 1, minHeight: sizing.inputHeight - 2, color: colors.text, ...typography.body },
  clearButton: { width: 32, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center' },
  filterButton: { width: sizing.inputHeight, height: sizing.inputHeight, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  pressed: { opacity: 0.72 },
  errorText: { color: colors.danger, ...typography.caption },
  quickActions: { flexDirection: 'row', gap: spacing.sm },
  quickAction: { flex: 1 },
  categories: { gap: spacing.sm },
  sectionTitle: { color: colors.textSecondary, ...typography.overline, textTransform: 'uppercase' },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: spacing.sm, borderBottomWidth: 2, borderBottomColor: colors.ink },
  resultsCopy: { flex: 1, gap: spacing.xxs },
  searchTitle: { color: colors.ink, ...typography.section },
  activeFilter: { maxWidth: '100%', minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.primarySoft },
  activeFilterLabel: { flexShrink: 1, color: colors.primary, ...typography.label },
  resultCount: { color: colors.textSecondary, ...typography.caption },
  refresh: { width: sizing.touchTarget, height: sizing.touchTarget, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  searching: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  state: { gap: spacing.md },
  empty: { gap: spacing.md, padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface, alignItems: 'stretch' },
  emptyTitle: { color: colors.text, textAlign: 'center', ...typography.section },
  emptyCopy: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  resultList: { gap: spacing.lg },
});
