import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { AvatarUserError, pickAvatarImage, type PreparedAvatar } from '@/modules/avatar/avatar-service';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';

type Props = {
  name: string;
  value: PreparedAvatar | null;
  onChange(value: PreparedAvatar | null): void;
};

type PermissionPrompt = { canAskAgain: boolean } | null;

/**
 * RF-154. Optional sign-up photo. It is only prepared locally here; it is
 * uploaded after the email is confirmed and the first session starts.
 * IMP-046: the system permission dialog always comes first (inside
 * pickAvatarImage). Only after a denial does the app explain why access is
 * needed and offer to try again or open the system settings.
 */
export function SignUpAvatarPicker({ name, value, onChange }: Props) {
  const [picking, setPicking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [permissionPrompt, setPermissionPrompt] = useState<PermissionPrompt>(null);
  const busyRef = useRef(false);

  async function choose() {
    if (busyRef.current) return;
    busyRef.current = true;
    setPicking(true);
    setFailure(null);
    try {
      const prepared = await pickAvatarImage();
      if (prepared) onChange(prepared);
    } catch (cause) {
      const permission = await ImagePicker.getMediaLibraryPermissionsAsync().catch(() => null);
      if (permission && !permission.granted) setPermissionPrompt({ canAskAgain: permission.canAskAgain });
      else setFailure(cause instanceof AvatarUserError ? cause.message : 'No pudimos preparar la foto. Elige otra.');
    } finally {
      busyRef.current = false;
      setPicking(false);
    }
  }

  function confirmPermission() {
    const prompt = permissionPrompt;
    setPermissionPrompt(null);
    if (prompt?.canAskAgain) void choose();
    else void Linking.openSettings().catch(() => setFailure('Abre los ajustes del teléfono y permite el acceso a fotos para Contrátame!.'));
  }

  return (
    <View style={styles.root}>
      <Text style={styles.label}>Foto de perfil (opcional)</Text>
      {value ? (
        <View style={styles.preview}>
          <UserAvatar name={name || 'Tu nombre'} previewUri={value.uri} size={88} testID="sign-up-avatar" />
          <View style={styles.previewActions}>
            <AppButton disabled={picking} label="Cambiar foto" onPress={() => void choose()} variant="secondary" />
            <AppButton disabled={picking} label="Quitar foto" onPress={() => onChange(null)} variant="ghost" />
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityHint="Abre tu galería. La foto es opcional."
          accessibilityLabel="Agregar foto de perfil"
          accessibilityRole="button"
          accessibilityState={{ busy: picking, disabled: picking }}
          disabled={picking}
          onPress={() => void choose()}
          style={({ pressed }) => [styles.dropzone, pressed && styles.dropzonePressed]}
        >
          <View style={styles.iconCircle}>
            {picking ? <ActivityIndicator color={colors.primary} size="small" /> : <AppIcon name="image" size={sizing.iconMd} />}
          </View>
          <View style={styles.dropzoneCopy}>
            <Text style={styles.dropzoneTitle}>{picking ? 'Preparando foto…' : 'Agregar foto'}</Text>
            <Text style={styles.hint}>Se recorta en cuadrado y se sube cuando confirmes tu correo. Puedes cambiarla después en Mi perfil.</Text>
          </View>
        </Pressable>
      )}
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <ConfirmationDialog
        cancelLabel="Ahora no"
        confirmLabel={permissionPrompt?.canAskAgain ? 'Intentar de nuevo' : 'Abrir ajustes'}
        icon="image"
        message={permissionPrompt?.canAskAgain
          ? 'Para elegir una foto, permite el acceso a tus fotos cuando el teléfono lo pregunte. La foto es opcional.'
          : 'El acceso a tus fotos está desactivado. Puedes activarlo en los ajustes del teléfono. La foto es opcional.'}
        onCancel={() => setPermissionPrompt(null)}
        onConfirm={confirmPermission}
        testID="photo-permission-dialog"
        title="Permitir acceso a tus fotos"
        visible={permissionPrompt !== null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  previewActions: { flex: 1, gap: spacing.sm },
  dropzone: { minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surface },
  dropzonePressed: { backgroundColor: colors.primarySoft },
  iconCircle: { width: 48, height: 48, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  dropzoneCopy: { flex: 1, gap: spacing.xs },
  dropzoneTitle: { color: colors.primary, ...typography.bodyStrong },
  hint: { color: colors.textSecondary, ...typography.caption },
});
