import { router } from 'expo-router';
import { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { LoadingState } from '@/components/ui/LoadingState';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { documentStatusLabel, legalConfig } from '@/modules/legal/legal-config';
import {
  acceptCurrentLegalDocuments,
  getMyLegalAcceptanceStatus,
  needsLegalAcceptance,
} from '@/modules/legal/legal-service';

type GateState = 'loading' | 'required' | 'accepted' | 'error';

/** RF-184: authenticated features remain unavailable until current versions are accepted. */
export function LegalAcceptanceGate({ children }: PropsWithChildren) {
  const [state, setState] = useState<GateState>('loading');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const status = await getMyLegalAcceptanceStatus();
      setState(needsLegalAcceptance(status) ? 'required' : 'accepted');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getMyLegalAcceptanceStatus()
      .then((status) => { if (active) setState(needsLegalAcceptance(status) ? 'required' : 'accepted'); })
      .catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, []);

  const retry = () => {
    setState('loading');
    void load();
  };

  const accept = async () => {
    setSaving(true);
    try {
      const status = await acceptCurrentLegalDocuments();
      setState(needsLegalAcceptance(status) ? 'required' : 'accepted');
    } catch {
      setState('error');
    } finally {
      setSaving(false);
    }
  };

  if (state === 'loading') return <LoadingState />;
  if (state === 'accepted') return children;

  return (
    <Screen
      contentStyle={styles.screen}
      header={<MarketplaceHeader eyebrow="ACTUALIZACIÓN LEGAL" title="Revisa las nuevas condiciones" subtitle="Necesitamos tu aceptación antes de continuar." />}
    >
      {state === 'error' ? (
        <InlineFeedbackBanner
          action={{ label: 'Reintentar', onPress: retry }}
          message="Comprueba tu conexión. No se registró ninguna aceptación."
          title="No pudimos consultar las condiciones"
          tone="danger"
        />
      ) : (
        <>
          <Text style={styles.intro}>
            Actualizamos las reglas del piloto académico, el tratamiento de datos, los plazos de conservación y el procedimiento de reclamos.
          </Text>
          <View style={styles.documentCard}>
            <Text style={styles.documentTitle}>Términos y condiciones</Text>
            <Text style={styles.documentStatus}>{documentStatusLabel(legalConfig.terms)}</Text>
            <AppButton label="Leer términos" onPress={() => router.push('/legal/terms' as never)} variant="secondary" />
          </View>
          <View style={styles.documentCard}>
            <Text style={styles.documentTitle}>Política de privacidad</Text>
            <Text style={styles.documentStatus}>{documentStatusLabel(legalConfig.privacy)}</Text>
            <AppButton label="Leer política" onPress={() => router.push('/legal/privacy' as never)} variant="secondary" />
          </View>
          <Text style={styles.notice}>
            Al seleccionar «Aceptar y continuar» registraremos en el servidor las versiones aceptadas y la fecha. La aceptación no autoriza pagos ni suscripciones.
          </Text>
          <AppButton label="Aceptar y continuar" loading={saving} onPress={() => void accept()} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  intro: { color: colors.text, ...typography.body },
  documentCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  documentTitle: { color: colors.ink, ...typography.section },
  documentStatus: { color: colors.textSecondary, ...typography.caption },
  notice: { color: colors.textSecondary, ...typography.caption },
});
