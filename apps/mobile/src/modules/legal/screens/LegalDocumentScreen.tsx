import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { documentStatusLabel, legalConfig } from '@/modules/legal/legal-config';
import { privacySections, termsSections } from '@/modules/legal/legal-content';

/** RF-165/RF-166: readable without a session (root route, outside the protected group). */
export function LegalDocumentScreen({ kind }: { kind: 'terms' | 'privacy' }) {
  const document = kind === 'terms' ? legalConfig.terms : legalConfig.privacy;
  const sections = kind === 'terms' ? termsSections : privacySections;
  const title = kind === 'terms' ? 'Términos y condiciones' : 'Política de privacidad';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/' as never));

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={back} eyebrow="LEGAL" title={title} subtitle={documentStatusLabel(document)} />}>
      {document.isDraft ? (
        <View accessibilityRole="alert" style={styles.draft} testID="legal-draft-banner">
          <Text style={styles.draftTitle}>Borrador</Text>
          <Text style={styles.draftBody}>Este documento está pendiente de revisión legal y de datos del responsable. Los valores marcados «Pendiente de definir» aún no fueron confirmados. No es asesoría legal.</Text>
        </View>
      ) : null}
      {sections.map((section) => (
        <View key={section.key} style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
          {section.paragraphs.map((paragraph) => <Text key={paragraph} style={styles.paragraph}>{paragraph}</Text>)}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  draft: { gap: spacing.xs, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.warningSoft },
  draftTitle: { color: colors.warning, ...typography.bodyStrong },
  draftBody: { color: colors.warning, ...typography.caption },
  section: { gap: spacing.sm },
  sectionTitle: { color: colors.navy, ...typography.section },
  paragraph: { color: colors.text, ...typography.body },
});
