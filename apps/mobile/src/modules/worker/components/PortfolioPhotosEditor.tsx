import { useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { FormField } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { WorkerSurface } from '@/modules/worker/components/WorkerSurface';
import { MAX_PORTFOLIO_CAPTION, MAX_PORTFOLIO_PHOTOS, nextPortfolioSortOrder, portfolioCaption, validatePortfolioCaption } from '@/modules/worker/portfolio';
import type { WorkerPortfolioItem } from '@/modules/worker/types';
import { workerFailureMessage } from '@/modules/worker/worker-errors';
import { deletePortfolioItem, pickAndUploadPortfolioImage } from '@/modules/worker/worker-service';

export function PortfolioPhotosEditor({ workerId, photos, onSaved }: {
  workerId: string;
  photos: WorkerPortfolioItem[];
  onSaved: () => Promise<unknown>;
}) {
  const [caption, setCaption] = useState('');
  const [captionError, setCaptionError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<WorkerPortfolioItem | null>(null);
  const busyRef = useRef(false);
  const full = photos.length >= MAX_PORTFOLIO_PHOTOS;

  async function run(action: () => Promise<void>, fallback: string, operation: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFailure(null);
    try { await action(); }
    catch (cause) { setFailure(workerFailureMessage(cause, fallback, operation)); }
    finally { busyRef.current = false; setBusy(false); }
  }

  function add() {
    const checked = validatePortfolioCaption(caption);
    if (!checked.ok) { setCaptionError(checked.error); return; }
    setCaptionError(undefined);
    void run(async () => {
      const added = await pickAndUploadPortfolioImage({
        workerId,
        title: checked.title,
        description: null,
        sortOrder: nextPortfolioSortOrder(photos),
      });
      if (!added) return;
      setCaption('');
      await onSaved();
    }, 'No se pudo subir la foto. Inténtalo nuevamente.', 'upload portfolio photo');
  }

  function remove(item: WorkerPortfolioItem) {
    void run(async () => {
      try { await deletePortfolioItem(workerId, item); }
      finally { await onSaved(); }
    }, 'No se pudo eliminar la foto.', 'delete portfolio photo');
  }

  return (
    <WorkerSurface title="Trabajos realizados">
      <Text accessibilityLabel={`${photos.length} de ${MAX_PORTFOLIO_PHOTOS} fotos`} style={styles.counter}>{photos.length} / {MAX_PORTFOLIO_PHOTOS} fotos</Text>
      <View style={styles.grid}>
        {photos.map((item, index) => {
          const text = portfolioCaption(item.title);
          return (
            <View key={item.id} style={styles.photo}>
              {item.preview_url
                ? <Image accessibilityLabel={text ?? `Foto ${index + 1}`} source={{ uri: item.preview_url }} style={styles.image} />
                : <View style={[styles.image, styles.fallback]}><AppIcon name="image" color={colors.textSecondary} /></View>}
              <View style={styles.photoRow}>
                <Text numberOfLines={2} style={styles.caption}>{text ?? 'Sin descripción'}</Text>
                <IconButton accessibilityLabel={`Eliminar ${text ?? `foto ${index + 1}`}`} disabled={busy} icon="trash" onPress={() => setPendingDelete(item)} tone="danger" />
              </View>
            </View>
          );
        })}
      </View>
      {full ? (
        <Text style={styles.help}>Llegaste al máximo de {MAX_PORTFOLIO_PHOTOS} fotos. Elimina una para subir otra.</Text>
      ) : (
        <>
          <FormField
            error={captionError}
            label="Descripción de la foto (opcional)"
            maxLength={MAX_PORTFOLIO_CAPTION}
            onChangeText={(value) => { setCaption(value); setCaptionError(undefined); }}
            placeholder="Ej. Instalación de tablero eléctrico"
            value={caption}
          />
          <AppButton icon="image" label="Elegir foto de la galería" loading={busy} onPress={add} />
          <Text style={styles.help}>Los clientes la verán en tu perfil apenas se suba. Usa solo fotos de trabajos tuyos.</Text>
        </>
      )}
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <ConfirmationDialog
        cancelLabel="Cancelar"
        confirmLabel="Eliminar"
        icon="trash"
        message="Dejará de verse en tu perfil y no podrás recuperarla."
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { const item = pendingDelete; setPendingDelete(null); if (item) remove(item); }}
        testID="delete-photo-dialog"
        title="¿Eliminar esta foto?"
        tone="danger"
        visible={pendingDelete !== null}
      />
    </WorkerSurface>
  );
}

const styles = StyleSheet.create({
  counter: { color: colors.textSecondary, ...typography.label },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  photo: { width: '48%', gap: spacing.xs },
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radii.lg, backgroundColor: colors.surfaceMuted },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  caption: { flex: 1, color: colors.text, ...typography.caption },
  help: { color: colors.textSecondary, ...typography.caption },
});
