import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import type { PublicWorkerPortfolioItem } from '@/modules/public-worker/types';
import { MAX_PORTFOLIO_PHOTOS, portfolioCaption } from '@/modules/worker/portfolio';

/** «Trabajos realizados»: small grid, tap to see each photo full screen. */
export function PortfolioGallery({ items }: { items: PublicWorkerPortfolioItem[] }) {
  const photos = items.slice(0, MAX_PORTFOLIO_PHOTOS);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  if (photos.length === 0) return null;
  return (
    <>
      <View style={styles.grid}>
        {photos.map((item, index) => {
          const caption = portfolioCaption(item.title);
          return (
            <Pressable
              accessibilityLabel={`Ver foto ${index + 1} de ${photos.length}${caption ? `: ${caption}` : ''}`}
              accessibilityRole="button"
              key={`${item.portfolio_item_id}:${item.signed_url ?? 'missing'}`}
              onPress={() => setOpenIndex(index)}
              style={({ pressed }) => [photos.length === 1 ? styles.single : styles.tile, pressed && styles.pressed]}
            >
              <PortfolioImage fit="cover" item={item} style={styles.thumbnail} />
              {caption ? <Text numberOfLines={2} style={styles.caption}>{caption}</Text> : null}
            </Pressable>
          );
        })}
      </View>
      {openIndex === null ? null : <PhotoViewer initialIndex={openIndex} onClose={() => setOpenIndex(null)} photos={photos} />}
    </>
  );
}

function PhotoViewer({ photos, initialIndex, onClose }: { photos: PublicWorkerPortfolioItem[]; initialIndex: number; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(initialIndex);
  const current = photos[index];
  const caption = portfolioCaption(current.title);
  return (
    <Modal animationType="fade" navigationBarTranslucent onRequestClose={onClose} statusBarTranslucent visible>
      <View style={[styles.viewer, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.lg }]} testID="portfolio-viewer">
        <View style={styles.viewerTop}>
          <Text style={styles.position}>{index + 1} / {photos.length}</Text>
          <Pressable accessibilityLabel="Cerrar foto" accessibilityRole="button" onPress={onClose} style={styles.close}>
            <AppIcon name="close" color={colors.white} size={sizing.iconLg} />
          </Pressable>
        </View>
        <FlatList
          data={photos}
          getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
          horizontal
          initialScrollIndex={initialIndex}
          keyExtractor={(item) => item.portfolio_item_id}
          onMomentumScrollEnd={({ nativeEvent }) => {
            const next = Math.round(nativeEvent.contentOffset.x / width);
            setIndex(Math.min(photos.length - 1, Math.max(0, next)));
          }}
          pagingEnabled
          renderItem={({ item }) => <View style={[styles.page, { width }]}><PortfolioImage fit="contain" item={item} style={styles.fullImage} /></View>}
          showsHorizontalScrollIndicator={false}
          style={styles.pages}
        />
        {caption || current.description ? (
          <View style={styles.viewerCopy}>
            {caption ? <Text style={styles.viewerCaption}>{caption}</Text> : null}
            {current.description ? <Text numberOfLines={5} style={styles.viewerDescription}>{current.description}</Text> : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function PortfolioImage({ item, fit, style }: { item: PublicWorkerPortfolioItem; fit: 'cover' | 'contain'; style: object }) {
  const [failed, setFailed] = useState(!item.signed_url);
  if (failed || !item.signed_url) {
    return <View style={[style, styles.fallback]}><AppIcon name="image" color={colors.textSecondary} size={sizing.iconLg} /></View>;
  }
  return <Image onError={() => setFailed(true)} resizeMode={fit} source={{ uri: item.signed_url }} style={style} />;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  tile: { width: '48.5%', gap: spacing.xs },
  single: { width: '100%', gap: spacing.xs },
  pressed: { opacity: 0.8 },
  thumbnail: { width: '100%', aspectRatio: 4 / 3, borderRadius: radii.lg, backgroundColor: colors.surfaceMuted },
  caption: { color: colors.text, ...typography.caption },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: colors.navyDeep },
  viewerTop: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sizing.screenPadding },
  position: { color: colors.textOnDark, ...typography.label },
  close: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center' },
  pages: { flex: 1 },
  page: { flex: 1, justifyContent: 'center' },
  fullImage: { width: '100%', height: '100%' },
  viewerCopy: { gap: spacing.xs, paddingHorizontal: sizing.screenPadding, paddingTop: spacing.md },
  viewerCaption: { color: colors.textOnDark, ...typography.bodyStrong },
  viewerDescription: { color: colors.textOnDarkMuted, ...typography.body },
});
