import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, spacing, typography } from '@/constants/theme';
import {
  AvatarUserError,
  pickAvatarImage,
  removeMyAvatar,
  uploadAvatar,
  type AvatarUploadStage,
  type PreparedAvatar,
} from '@/modules/avatar/avatar-service';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';

const stageCopy: Record<AvatarUploadStage, string> = {
  uploading: 'Subiendo foto…',
  saving: 'Guardando en tu perfil…',
  cleaning: 'Terminando…',
};

type Props = {
  profileId: string;
  name: string;
  avatarPath: string | null;
  onChanged(): Promise<void> | void;
};

export function AvatarEditor({ profileId, name, avatarPath, onChanged }: Props) {
  const [preview, setPreview] = useState<PreparedAvatar | null>(null);
  const [stage, setStage] = useState<AvatarUploadStage | 'picking' | 'removing' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const busyRef = useRef(false);

  async function run(task: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setFailure(null);
    try { await task(); }
    catch (cause) {
      setFailure(cause instanceof AvatarUserError ? cause.message : 'No pudimos actualizar tu foto. Revisa tu conexión e inténtalo nuevamente.');
    } finally {
      busyRef.current = false;
      setStage(null);
    }
  }

  function change() {
    void run(async () => {
      setStage('picking');
      const prepared = await pickAvatarImage();
      if (!prepared) return;
      setPreview(prepared);
      try {
        await uploadAvatar(profileId, prepared, setStage);
        await onChanged();
      } finally {
        setPreview(null);
      }
    });
  }

  function remove() {
    Alert.alert('Quitar foto de perfil', 'Se mostrarán tus iniciales en lugar de la foto.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: () => void run(async () => {
          setStage('removing');
          await removeMyAvatar(profileId);
          await onChanged();
        }),
      },
    ]);
  }

  const busy = stage !== null;
  const status = stage === 'picking' ? 'Preparando foto…'
    : stage === 'removing' ? 'Quitando foto…'
      : stage ? stageCopy[stage] : null;

  return (
    <View style={styles.root}>
      <UserAvatar name={name} path={avatarPath} previewUri={preview?.uri} size={88} testID="avatar-editor-avatar" />
      <View style={styles.copy}>
        <Text style={styles.title}>Foto de perfil</Text>
        <Text style={styles.hint}>Usa una foto clara de tu rostro. Se recorta en cuadrado y se comprime antes de subirla.</Text>
        {status ? <View style={styles.status}><ActivityIndicator color={colors.primary} size="small" /><Text style={styles.hint}>{status}</Text></View> : null}
        {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
        <View style={styles.actions}>
          <AppButton disabled={busy} label={avatarPath ? 'Cambiar foto' : 'Agregar foto'} onPress={change} variant="secondary" />
          {avatarPath ? <AppButton disabled={busy} label="Quitar foto" onPress={remove} variant="ghost" /> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start' },
  copy: { flex: 1, gap: spacing.sm },
  title: { color: colors.text, ...typography.bodyStrong },
  hint: { color: colors.textSecondary, ...typography.caption },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { gap: spacing.sm },
});
