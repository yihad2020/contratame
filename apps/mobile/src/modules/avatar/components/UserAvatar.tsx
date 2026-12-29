import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, typography } from '@/constants/theme';
import { avatarInitials } from '@/modules/avatar/avatar-model';
import { useAvatarUrl } from '@/modules/avatar/use-avatar-url';

type Props = {
  path?: string | null;
  name: string;
  size?: number;
  /** Local preview (e.g. a photo not yet uploaded). Takes precedence over path. */
  previewUri?: string | null;
  testID?: string;
};

/** RF-155/RF-156: avatar with an initials fallback. Decorative for screen readers. */
export function UserAvatar({ path, name, size = 48, previewUri, testID }: Props) {
  const remoteUrl = useAvatarUrl(previewUri ? null : path);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = previewUri ?? remoteUrl;
  const showImage = Boolean(uri) && uri !== failedUri;
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.root, dimension]}
      testID={testID}
    >
      {showImage ? (
        <Image
          accessibilityIgnoresInvertColors
          onError={() => setFailedUri(uri ?? null)}
          resizeMode="cover"
          source={{ uri: uri as string }}
          style={styles.image}
          testID={testID ? `${testID}-image` : undefined}
        />
      ) : (
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.initials, { fontSize: Math.max(12, Math.round(size * 0.36)), lineHeight: Math.round(Math.max(12, size * 0.36) * 1.3) }]}>{avatarInitials(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, flexShrink: 0, aspectRatio: 1 },
  // Fills the circle and crops (never stretches) photos of any aspect ratio.
  image: { width: '100%', height: '100%' },
  initials: { color: colors.primary, ...typography.bodyStrong },
});
