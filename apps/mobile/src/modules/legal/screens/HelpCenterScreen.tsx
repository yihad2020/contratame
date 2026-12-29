import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { SettingsRow } from '@/components/ui/SettingsRow';
import { colors, spacing, typography } from '@/constants/theme';
import { helpTopics, type HelpTopicKey } from '@/modules/legal/help-content';

function topic(key: HelpTopicKey) {
  return helpTopics.find((item) => item.key === key)!;
}

function openTopic(key: HelpTopicKey) {
  router.push({ pathname: '/(app)/help/[topic]', params: { topic: key } } as never);
}

/** RF-158: help center with every section reachable in at most two taps. */
export function HelpCenterScreen() {
  const groups: { label: string; rows: { key: string; icon: Parameters<typeof SettingsRow>[0]['icon']; title: string; subtitle: string; onPress: () => void }[] }[] = [
    {
      label: 'Soporte',
      rows: [
        { key: 'talk', icon: 'chat', title: 'Hablar con soporte', subtitle: 'Escríbenos tu consulta; respondemos dentro de la app', onPress: () => router.push('/(app)/support/new' as never) },
        { key: 'problem', icon: 'report', title: 'Reportar un problema', subtitle: 'Errores de la app, reservas o pagos acordados', onPress: () => router.push({ pathname: '/(app)/support/new', params: { category: 'technical' } } as never) },
        { key: 'mine', icon: 'requests', title: 'Mis consultas', subtitle: 'Estado y respuestas de tus consultas', onPress: () => router.push('/(app)/support' as never) },
        { key: 'emergencies', icon: 'error', title: topic('emergencies').title, subtitle: topic('emergencies').subtitle, onPress: () => openTopic('emergencies') },
      ],
    },
    {
      label: 'Aprende',
      rows: (['faq', 'safety', 'how-it-works', 'verification'] as HelpTopicKey[]).map((key) => ({
        key, icon: topic(key).icon, title: topic(key).title, subtitle: topic(key).subtitle, onPress: () => openTopic(key),
      })),
    },
    {
      label: 'Legal',
      rows: [
        { key: 'terms', icon: 'document', title: 'Términos y condiciones', subtitle: 'Reglas de uso de la app', onPress: () => router.push('/legal/terms' as never) },
        { key: 'privacy', icon: 'lock', title: 'Política de privacidad', subtitle: 'Qué datos tratamos y tus derechos', onPress: () => router.push('/legal/privacy' as never) },
        { key: 'notices', icon: topic('notices').icon, title: topic('notices').title, subtitle: topic('notices').subtitle, onPress: () => openTopic('notices') },
      ],
    },
  ];

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={() => router.back()} eyebrow="AYUDA" title="Centro de ayuda" subtitle="Respuestas, seguridad y soporte." />}>
      {groups.map((group) => (
        <View key={group.label} style={styles.group}>
          <Text style={styles.groupLabel}>{group.label}</Text>
          <View>{group.rows.map((row) => <SettingsRow key={row.key} icon={row.icon} onPress={row.onPress} subtitle={row.subtitle} title={row.title} />)}</View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.xl, paddingTop: spacing.lg },
  group: { gap: spacing.xs },
  groupLabel: { color: colors.textSecondary, ...typography.overline },
});
