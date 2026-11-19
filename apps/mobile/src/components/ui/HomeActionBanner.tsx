import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

const ARTWORK_CLEARANCE = 112;

const bannerImage = require('../../../assets/images/home/home-action-banner.png') as ImageSourcePropType;

export type HomeActionBannerProps = {
  workerTitle: string;
  workerDescription: string;
  workerLoading: boolean;
  startingWorker: boolean;
  workerError?: string | null;
  onExplore: () => void;
  onWorkerPress: () => void;
};

export function HomeActionBanner({
  workerTitle,
  workerDescription,
  workerLoading,
  startingWorker,
  workerError,
  onExplore,
  onWorkerPress,
}: HomeActionBannerProps) {
  const workerBusy = workerLoading || startingWorker;

  return (
    <View style={styles.root}>
      <ImageBackground
        accessibilityIgnoresInvertColors
        imageStyle={styles.image}
        resizeMode="cover"
        source={bannerImage}
        style={styles.background}
      >
        <View pointerEvents="none" style={styles.scrim} />
        <View style={styles.actions}>
          <Pressable
            accessibilityHint="Abre Explorar para buscar profesionales"
            accessibilityLabel="Necesito un servicio. Busca por oficio, zona o servicio"
            accessibilityRole="button"
            android_ripple={{ color: 'rgba(255, 255, 255, 0.18)' }}
            onPress={onExplore}
            style={({ pressed }) => [styles.action, styles.primary, pressed && styles.primaryPressed]}
          >
            <View style={[styles.iconBox, styles.primaryIconBox]}>
              <AppIcon name="search" color={colors.white} size={sizing.iconMd} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.primaryTitle}>Necesito un servicio</Text>
              <Text style={styles.primaryDescription}>Busca por oficio, zona o servicio</Text>
            </View>
            <AppIcon name="chevronRight" color={colors.white} size={sizing.iconSm} />
          </Pressable>

          <Pressable
            accessibilityHint="Abre tu perfil profesional"
            accessibilityLabel={`${workerTitle}. ${workerDescription}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: workerBusy, busy: workerBusy }}
            android_ripple={{ color: 'rgba(211, 241, 217, 0.16)' }}
            disabled={workerBusy}
            onPress={onWorkerPress}
            style={({ pressed }) => [
              styles.action,
              styles.secondary,
              pressed && styles.secondaryPressed,
              workerBusy && styles.busy,
            ]}
          >
            <View style={[styles.iconBox, styles.secondaryIconBox]}>
              <AppIcon name="briefcase" color={colors.green} size={sizing.iconMd} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.secondaryTitle}>{workerTitle}</Text>
              <Text style={styles.secondaryDescription}>{workerDescription}</Text>
            </View>
            {workerBusy ? (
              <ActivityIndicator accessibilityLabel="Cargando" color={colors.greenSoft} size="small" testID="home-banner-worker-loading" />
            ) : (
              <AppIcon name="chevronRight" color={colors.textOnDarkMuted} size={sizing.iconSm} />
            )}
          </Pressable>

          {workerError ? <ErrorMessage>{workerError}</ErrorMessage> : null}
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignSelf: 'stretch',
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.navySoft,
    backgroundColor: colors.navy,
    overflow: 'hidden',
  },
  // Keeps the artwork visible above the actions now that the banner has no text block.
  background: { padding: spacing.lg, paddingTop: ARTWORK_CLEARANCE },
  image: { borderRadius: radii.xl },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 34, 55, 0.24)' },
  actions: { gap: spacing.sm },
  action: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  primary: { backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed, opacity: 0.94 },
  secondary: {
    minHeight: sizing.touchTarget + spacing.lg,
    backgroundColor: 'rgba(20, 34, 55, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(211, 241, 217, 0.32)',
  },
  secondaryPressed: { backgroundColor: colors.navySoft, opacity: 0.94 },
  busy: { opacity: 0.72 },
  iconBox: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  primaryIconBox: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  secondaryIconBox: { backgroundColor: colors.greenSoft },
  copy: { flex: 1, gap: spacing.xxs },
  primaryTitle: { color: colors.white, ...typography.section },
  primaryDescription: { color: colors.textOnDark, ...typography.caption },
  secondaryTitle: { color: colors.white, ...typography.bodyStrong },
  secondaryDescription: { color: colors.textOnDarkMuted, ...typography.caption },
});
