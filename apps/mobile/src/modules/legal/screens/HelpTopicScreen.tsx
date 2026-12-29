import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { findHelpTopic } from '@/modules/legal/help-content';

export function HelpTopicScreen({ topicParam }: { topicParam: string | string[] | undefined }) {
  const topic = findHelpTopic(Array.isArray(topicParam) ? topicParam[0] : topicParam);
  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={() => router.back()} eyebrow="AYUDA" title={topic?.title ?? 'Ayuda'} subtitle={topic?.subtitle} />}>
      {!topic ? <ErrorMessage>No encontramos esta sección de ayuda.</ErrorMessage> : (
        <>
          {topic.entries.map((entry) => (
            <View key={entry.title} style={styles.entry}>
              <Text accessibilityRole="header" style={styles.title}>{entry.title}</Text>
              <Text style={styles.body}>{entry.body}</Text>
            </View>
          ))}
          {topic.key === 'safety' || topic.key === 'emergencies' ? (
            <AppButton label="Escribir a soporte" icon="chat" variant="secondary" onPress={() => router.push({ pathname: '/(app)/support/new', params: { category: 'security_scam' } } as never)} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingTop: spacing.lg },
  entry: { gap: spacing.xs, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  title: { color: colors.text, ...typography.bodyStrong },
  body: { color: colors.textSecondary, ...typography.body },
});
