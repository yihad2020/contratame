import { IconButton } from '@/components/ui/IconButton';

/** Hidden until the real state is known, so an empty heart never means «we don't know». */
export function FavoriteButton({ isFavorite, workerName, onToggle }: {
  isFavorite: boolean | undefined;
  workerName: string;
  onToggle: (wasFavorite: boolean) => void;
}) {
  if (isFavorite === undefined) return null;
  return (
    <IconButton
      accessibilityLabel={isFavorite ? `Quitar a ${workerName} de favoritos` : `Guardar a ${workerName} en favoritos`}
      active={isFavorite}
      icon={isFavorite ? 'heart' : 'heartOutline'}
      onPress={() => onToggle(isFavorite)}
      tone={isFavorite ? 'danger' : 'neutral'}
    />
  );
}
