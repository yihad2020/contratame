import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AuthGlassScreen } from '@/components/brand/AuthGlassScreen';
import { AppButton } from '@/components/ui/AppButton';
import { Body, DisplayTitle, ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { biometricOutcomeMessage, canOfferBiometric, type BiometricOutcome } from '@/modules/auth/access-lock';
import { useAuth } from '@/modules/auth/auth-context';

/**
 * IMP-031 / RF-173: prompts automatically once per lock, never re-prompts after
 * a cancel, and falls back to the password after lockout, unavailability or
 * MAX_BIOMETRIC_ATTEMPTS failures.
 */
export function BiometricUnlockScreen() {
  const { biometricLabel, continueWithPassword, unlockWithBiometrics } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<BiometricOutcome | null>(null);
  const autoPrompted = useRef(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  async function unlock() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await unlockWithBiometrics();
      if (!mounted.current || outcome === 'success') return;
      const nextAttempts = outcome === 'failed' ? attempts + 1 : attempts;
      setAttempts(nextAttempts);
      setLastOutcome(outcome);
      setError(biometricOutcomeMessage(outcome, nextAttempts));
    } catch {
      if (mounted.current) {
        setLastOutcome('unavailable');
        setError(biometricOutcomeMessage('unavailable', attempts));
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  useEffect(() => {
    mounted.current = true;
    if (!autoPrompted.current) {
      autoPrompted.current = true;
      void unlock();
    }
    return () => { mounted.current = false; };
    // Auto-prompt exactly once per mounted lock screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const offerBiometric = canOfferBiometric(lastOutcome, attempts);

  return (
    <AuthGlassScreen>
      <View style={styles.iconSurface}>
        <Image
          accessibilityIgnoresInvertColors
          source={require('../../../assets/images/contratame-app-icon.png')}
          style={styles.icon}
        />
      </View>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>ACCESO PROTEGIDO</Text>
        <DisplayTitle>Desbloquea Contrátame!</DisplayTitle>
        <Body muted>Confirma tu identidad para abrir la sesión recordada en este dispositivo.</Body>
      </View>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <View style={styles.actions}>
        {offerBiometric ? <AppButton label={`Usar ${biometricLabel.toLocaleLowerCase('es-BO')}`} loading={busy} onPress={() => void unlock()} /> : null}
        <AppButton label="Usar correo y contraseña" variant={offerBiometric ? 'secondary' : 'primary'} disabled={busy} onPress={() => void continueWithPassword()} />
      </View>
    </AuthGlassScreen>
  );
}

const styles = StyleSheet.create({
  iconSurface: {
    alignSelf: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radii.xl,
    padding: spacing.xs,
  },
  icon: { width: 88, height: 88, borderRadius: radii.lg },
  heading: { alignItems: 'center', gap: spacing.xs },
  eyebrow: { color: colors.primary, ...typography.overline },
  actions: { gap: spacing.sm },
});
