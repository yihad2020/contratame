import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, radii, typography } from '@/constants/theme';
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
  const dimension = { width: size, height: size, borderRadius: radii.pill };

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
          source={{ uri: uri as string }}
          style={dimension}
          testID={testID ? `${testID}-image` : undefined}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: Math.max(12, Math.round(size * 0.36)) }]}>{avatarInitials(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  initials: { color: colors.primary, ...typography.bodyStrong },
});
