import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { notificationFailureMessage } from '@/modules/notification/notification-errors';
import { pushPermissionMessage, type PushPermissionState } from '@/modules/notification/push-notification-model';
import { getPushPermissionState, synchronizePushRegistration } from '@/modules/notification/push-notification-service';

export function PushPermissionCard() {
  const [state, setState] = useState<PushPermissionState>('unsupported');
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void getPushPermissionState()
      .then((result) => { if (current) setState(result); })
      .catch(() => { if (current) setFailure('No pudimos consultar los permisos de Android.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, []);

  if (state === 'unsupported' && !loading) return null;

  async function enable() {
    setLoading(true);
    setFailure(null);
    try {
      setState(await synchronizePushRegistration(true));
    } catch (cause) {
      setFailure(notificationFailureMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  const granted = state === 'granted';
  return (
    <View style={[styles.card, granted && styles.grantedCard]}>
      <View style={[styles.icon, granted && styles.grantedIcon]}>
        <AppIcon name={granted ? 'check' : 'notifications'} color={granted ? colors.success : colors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{granted ? 'Avisos activos' : 'No te pierdas una actualización'}</Text>
        <Text style={styles.body}>{pushPermissionMessage(state)}</Text>
        {failure ? <Text style={styles.failure}>{failure}</Text> : null}
      </View>
      {!granted ? (
        <AppButton
          label={state === 'denied' ? 'Abrir ajustes' : 'Activar'}
          loading={loading}
          variant="secondary"
          onPress={() => { if (state === 'denied') void Linking.openSettings(); else void enable(); }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  grantedCard: { borderColor: colors.greenSoft },
  icon: {
    width: sizing.touchTarget,
    height: sizing.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  grantedIcon: { backgroundColor: colors.successSoft },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.navy, ...typography.bodyStrong },
  body: { color: colors.textSecondary, ...typography.caption },
  failure: { color: colors.danger, ...typography.caption },
});
