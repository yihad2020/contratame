import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type PropsWithChildren } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { StepProgress } from '@/components/ui/StepProgress';
import { spacing } from '@/constants/theme';
import { WORKER_STEP_COUNT, workerStepLabel } from '@/modules/worker/onboarding-steps';

type PendingExit = 'back' | 'exit' | null;

/**
 * MOD-02 step frame. IMP-046 redesign:
 * - «Perfil laboral · Paso X de 6» with a discreet segmented indicator (no percentage).
 * - `onSaveAndExit` enables «Guardar y salir»; it must resolve `true` only after the
 *   draft was really saved, otherwise the user stays on the step.
 * - `dirty` protects unsaved input: leaving asks «¿Descartar cambios?» first.
 */
export function OnboardingScaffold({
  step,
  title,
  description,
  children,
  onNext,
  nextLabel = 'Guardar y continuar',
  nextLoading = false,
  nextDisabled = false,
  dirty = false,
  onSaveAndExit,
}: PropsWithChildren<{
  step: number;
  title: string;
  description: string;
  onNext?: () => void;
  nextLabel?: string;
  nextLoading?: boolean;
  nextDisabled?: boolean;
  dirty?: boolean;
  onSaveAndExit?: () => Promise<boolean>;
}>) {
  const [pendingExit, setPendingExit] = useState<PendingExit>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [savingExit, setSavingExit] = useState(false);

  const goBack = useCallback(() => (
    step === 1 ? router.replace('/(app)/home') : router.push(`/(app)/worker-onboarding/step/${step - 1}` as never)
  ), [step]);
  const exitToHome = useCallback(() => router.replace('/(app)/home'), []);

  const requestBack = useCallback(() => {
    if (dirty) { setPendingExit('back'); return; }
    goBack();
  }, [dirty, goBack]);

  function requestExit() {
    if (onSaveAndExit) { setConfirmSave(true); return; }
    if (dirty) { setPendingExit('exit'); return; }
    exitToHome();
  }

  async function saveAndExit() {
    if (!onSaveAndExit || savingExit) return;
    setSavingExit(true);
    try {
      const saved = await onSaveAndExit();
      setConfirmSave(false);
      if (saved) exitToHome();
    } finally {
      setSavingExit(false);
    }
  }

  function discard() {
    const target = pendingExit;
    setPendingExit(null);
    if (target === 'back') goBack();
    else exitToHome();
  }

  // Android back: ask before dropping unsaved input; otherwise keep the default behaviour.
  useFocusEffect(useCallback(() => {
    if (!dirty) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { requestBack(); return true; });
    return () => subscription.remove();
  }, [dirty, requestBack]));

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={requestBack} eyebrow={workerStepLabel(step)} title={title} subtitle={description} />}>
      <StepProgress current={step} hideLabel stepTitle={title} total={WORKER_STEP_COUNT} label={workerStepLabel(step)} />
      <View style={styles.content}>{children}</View>
      {onNext ? (
        <View style={styles.actions}>
          <AppButton label={nextLabel} loading={nextLoading} disabled={nextDisabled} onPress={onNext} />
          <AppButton disabled={nextLoading} label={onSaveAndExit ? 'Guardar y salir' : 'Salir'} variant="ghost" onPress={requestExit} />
        </View>
      ) : null}

      <ConfirmationDialog
        busy={savingExit}
        cancelLabel="Seguir aquí"
        confirmLabel="Guardar y salir"
        icon="check"
        message="Guardaremos lo que completaste en este paso. Podrás continuar después desde Inicio."
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => void saveAndExit()}
        testID="save-and-exit-dialog"
        title="Guardar y salir"
        tone="success"
        visible={confirmSave}
      />
      <ConfirmationDialog
        cancelLabel="Seguir editando"
        confirmLabel="Descartar"
        icon="trash"
        message="Lo que escribiste y no guardaste en este paso se perderá. Lo que ya guardaste se conserva."
        onCancel={() => setPendingExit(null)}
        onConfirm={discard}
        testID="discard-dialog"
        title="¿Descartar cambios?"
        tone="danger"
        visible={pendingExit !== null}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  content: { gap: spacing.lg },
  actions: { gap: spacing.sm, paddingTop: spacing.sm },
});
