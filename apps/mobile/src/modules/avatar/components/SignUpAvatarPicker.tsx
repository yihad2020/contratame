import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, spacing, typography } from '@/constants/theme';
import { AvatarUserError, pickAvatarImage, type PreparedAvatar } from '@/modules/avatar/avatar-service';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';

type Props = {
  name: string;
  value: PreparedAvatar | null;
  onChange(value: PreparedAvatar | null): void;
};

/**
 * RF-154. Optional sign-up photo. It is only prepared locally here; it is
 * uploaded after the email is confirmed and the first session starts.
 */
export function SignUpAvatarPicker({ name, value, onChange }: Props) {
  const [picking, setPicking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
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
      setFailure(cause instanceof AvatarUserError ? cause.message : 'No pudimos preparar la foto. Elige otra.');
    } finally {
      busyRef.current = false;
      setPicking(false);
    }
  }

  return (
    <View style={styles.root}>
      <UserAvatar name={name || 'Tu nombre'} previewUri={value?.uri} size={88} testID="sign-up-avatar" />
      <View style={styles.copy}>
        <Text style={styles.hint}>Opcional. Se recorta en cuadrado y se sube cuando confirmes tu correo. Puedes cambiarla después en Mi perfil.</Text>
        {picking ? <View style={styles.status}><ActivityIndicator color={colors.primary} size="small" /><Text style={styles.hint}>Preparando foto…</Text></View> : null}
        {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
        <AppButton disabled={picking} label={value ? 'Cambiar foto' : 'Elegir foto'} onPress={() => void choose()} variant="secondary" />
        {value ? <AppButton disabled={picking} label="Quitar foto" onPress={() => onChange(null)} variant="ghost" /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start' },
  copy: { flex: 1, gap: spacing.sm },
  hint: { color: colors.textSecondary, ...typography.caption },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
