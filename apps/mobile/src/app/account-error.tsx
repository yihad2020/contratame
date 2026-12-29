import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { Screen } from '@/components/ui/Screen';
import { Body, DisplayTitle } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { classifyAuthFailure } from '@/modules/auth/auth-feedback';

/**
 * RF-006 / RF-010: shown for `profileMissing` and `error`. IMP-046 redesign:
 * says what happened, keeps the protected area closed and offers the two real
 * next actions (retry or sign out). The technical detail stays visible.
 */
export default function AccountErrorScreen() {
  const { state, errorMessage, reloadProfile, signOut } = useAuth();
  const [busyAction, setBusyAction] = useState<'retry' | 'signOut' | null>(null);
  const [attempts, setAttempts] = useState(0);

  async function retry() {
    setBusyAction('retry');
    try {
      await reloadProfile();
    } finally {
      setAttempts((value) => value + 1);
      setBusyAction(null);
    }
  }

  async function exit() {
    setBusyAction('signOut');
    try {
      await signOut();
    } catch {
      setBusyAction(null);
    }
  }

  const missing = state === 'profileMissing';
  const failure = errorMessage ? classifyAuthFailure({ message: errorMessage }) : null;
  const title = missing
    ? 'No encontramos el perfil de tu cuenta'
    : failure?.kind === 'network' ? 'No pudimos conectar' : failure?.kind === 'expiredLink' ? 'El enlace ya no es válido' : 'No pudimos cargar tu cuenta';
  const explanation = missing
    ? 'Tu sesión es válida, pero falta la información de perfil asociada. Por seguridad no abrimos tu cuenta sin ella.'
    : failure?.kind === 'network'
      ? 'No hubo respuesta del servidor al cargar tu cuenta. Revisa tu conexión a internet.'
      : failure?.kind === 'expiredLink'
        ? 'El enlace que abriste venció o ya se usó. Inicia sesión otra vez; si tu correo no está confirmado podrás pedir un correo nuevo.'
        : 'Ocurrió un problema al revisar tu sesión o tu perfil. Tu cuenta sigue protegida mientras no se resuelva.';
  const next = missing || failure?.kind === 'expiredLink'
    ? 'Reintenta una vez. Si sigue igual, cierra sesión y vuelve a ingresar.'
    : 'Toca «Reintentar». Si el problema continúa, cierra sesión y vuelve a ingresar.';

  return (
    <Screen contentStyle={styles.screen}>
      <StatusBar style="dark" />
      <BrandLogo width={132} />
      <View style={styles.body}>
        <View style={styles.icon}>
          <AppIcon color={colors.danger} name={failure?.kind === 'network' ? 'refresh' : 'error'} size={sizing.iconLg} />
        </View>
        <View style={styles.heading}>
          <DisplayTitle>{title}</DisplayTitle>
          <Body>{explanation}</Body>
        </View>
        <View style={styles.nextStep}>
          <Text style={styles.nextLabel}>QUÉ HACER AHORA</Text>
          <Text style={styles.nextText}>{next}</Text>
        </View>
        {attempts > 0 && busyAction === null ? (
          <InlineFeedbackBanner
            message="Volvimos a intentarlo y el problema continúa."
            title="Todavía no se pudo cargar"
            tone="warning"
          />
        ) : null}
        {errorMessage ? <Text selectable style={styles.detail}>Detalle: {errorMessage}</Text> : null}
      </View>
      <View style={styles.actions}>
        <AppButton disabled={busyAction === 'signOut'} label="Reintentar" loading={busyAction === 'retry'} onPress={() => void retry()} />
        <AppButton disabled={busyAction === 'retry'} label="Cerrar sesión" loading={busyAction === 'signOut'} onPress={() => void exit()} variant="secondary" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.xl, paddingTop: spacing.lg },
  body: { gap: spacing.lg },
  icon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.dangerSoft },
  heading: { gap: spacing.sm },
  nextStep: { gap: spacing.xs, padding: spacing.lg, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  nextLabel: { color: colors.textSecondary, ...typography.overline },
  nextText: { color: colors.text, ...typography.body },
  detail: { color: colors.textSecondary, ...typography.caption },
  actions: { marginTop: 'auto', gap: spacing.sm },
});
