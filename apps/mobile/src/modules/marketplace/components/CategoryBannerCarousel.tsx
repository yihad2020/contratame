import { useState } from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import type { MarketplaceCategory } from '@/modules/marketplace/types';

const bannerBySlug: Record<string, ImageSourcePropType> = {
  electricidad: require('../../../../assets/images/categories/slideshow-concepts/electricidad-v1.png'),
  plomeria: require('../../../../assets/images/categories/slideshow-concepts/plomeria-v1.png'),
  carpinteria: require('../../../../assets/images/categories/slideshow-concepts/carpinteria-v1.png'),
  construccion: require('../../../../assets/images/categories/slideshow-concepts/construccion-v1.png'),
  limpieza: require('../../../../assets/images/categories/slideshow-concepts/limpieza-v1.png'),
};

export function hasMarketplaceCategoryBanner(category: MarketplaceCategory) {
  return Object.prototype.hasOwnProperty.call(bannerBySlug, category.slug);
}

type CategoryBannerCarouselProps = {
  categories: MarketplaceCategory[];
  selectedCategoryId: string;
  onSelect: (categoryId: string) => void;
};

export function CategoryBannerCarousel({ categories, selectedCategoryId, onSelect }: CategoryBannerCarouselProps) {
  const { width } = useWindowDimensions();
  const [visibleIndex, setVisibleIndex] = useState(0);
  const visibleCategories = categories.filter(hasMarketplaceCategoryBanner);
  const bannerWidth = Math.max(
    0,
    Math.min(width - sizing.screenPadding * 2, sizing.screenMaxWidth - sizing.screenPadding * 2),
  );

  function updateVisibleIndex(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!bannerWidth) return;
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / bannerWidth);
    setVisibleIndex(Math.max(0, Math.min(nextIndex, visibleCategories.length - 1)));
  }

  if (visibleCategories.length === 0) return null;

  return (
    <View style={styles.root}>
      <ScrollView
        accessibilityLabel="Categorías de servicios"
        contentContainerStyle={styles.track}
        decelerationRate="fast"
        horizontal
        onMomentumScrollEnd={updateVisibleIndex}
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={bannerWidth}
        style={{ width: bannerWidth }}
      >
        {visibleCategories.map((category) => {
          const selected = selectedCategoryId === category.id;
          const source = bannerBySlug[category.slug];
          return (
            <View key={category.id} style={{ width: bannerWidth }}>
              <Pressable
                accessibilityLabel={`${selected ? 'Quitar filtro' : 'Explorar'} ${category.name}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onSelect(category.id)}
                style={({ pressed }) => [styles.banner, selected && styles.bannerSelected, pressed && styles.pressed]}
              >
                <ImageBackground
                  imageStyle={styles.image}
                  resizeMode="cover"
                  source={source}
                  style={styles.imageBackground}
                >
                  <View style={styles.scrim} />
                  <View style={styles.signature}>
                    <View style={styles.signatureRule} />
                    <View>
                      <Text style={styles.signatureBrand}>CONTRÁTAME!</Text>
                      <Text style={styles.signatureTagline}>TALENTO CERCA DE TI</Text>
                    </View>
                  </View>
                  <View style={styles.copy}>
                    <Text style={styles.eyebrow}>{selected ? 'CATEGORÍA ACTIVA' : 'SERVICIO LOCAL'}</Text>
                    <Text style={styles.title}>{category.name}</Text>
                    <View style={styles.action}>
                      <Text style={styles.actionText}>{selected ? 'Mostrando trabajadores' : 'Ver trabajadores'}</Text>
                      <AppIcon name={selected ? 'check' : 'chevronRight'} color={colors.white} size={sizing.iconSm} />
                    </View>
                  </View>
                </ImageBackground>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      <View accessibilityLabel={`Categoría ${visibleIndex + 1} de ${visibleCategories.length}`} style={styles.pagination}>
        {visibleCategories.map((category, index) => (
          <View key={category.id} style={[styles.dot, index === visibleIndex && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  track: { alignItems: 'stretch' },
  banner: {
    height: 204,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.navy,
    overflow: 'hidden',
  },
  bannerSelected: { borderWidth: 2, borderColor: colors.green },
  pressed: { opacity: 0.88 },
  imageBackground: { flex: 1, justifyContent: 'space-between', padding: spacing.lg },
  image: { borderRadius: radii.xl },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(11, 29, 49, 0.12)' },
  signature: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  signatureRule: { width: 3, height: 31, borderRadius: radii.pill, backgroundColor: colors.green },
  signatureBrand: { color: colors.white, ...typography.overline },
  signatureTagline: { color: colors.textOnDarkMuted, fontSize: 9, lineHeight: 12, fontWeight: '700', letterSpacing: 1.1 },
  copy: { alignItems: 'flex-start', gap: spacing.xxs },
  eyebrow: { color: colors.greenSoft, ...typography.overline },
  title: { color: colors.white, ...typography.display, fontSize: 30, lineHeight: 34 },
  action: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(20, 34, 55, 0.72)',
  },
  actionText: { color: colors.white, ...typography.caption, fontWeight: '700' },
  pagination: { minHeight: sizing.iconSm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  dot: { width: 7, height: 7, borderRadius: radii.pill, backgroundColor: colors.borderStrong },
  dotActive: { width: 24, backgroundColor: colors.primary },
});
