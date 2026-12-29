import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, typography } from '@/constants/theme';

/** RF-167: Terms and Privacy are reachable before signing in or creating an account. */
export function LegalLinks() {
  return (
    <Text style={styles.text} testID="legal-links">
      <Link accessibilityRole="link" href={'/legal/terms' as never} style={styles.link}>Términos y condiciones</Link>
      {'  ·  '}
      <Link accessibilityRole="link" href={'/legal/privacy' as never} style={styles.link}>Política de privacidad</Link>
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.textSecondary, textAlign: 'center', ...typography.caption },
  link: { color: colors.primary, fontWeight: '700' },
});
