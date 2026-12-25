export const MAX_PORTFOLIO_PHOTOS = 4;
export const MAX_PORTFOLIO_CAPTION = 80;

/** Stored when the worker writes no caption, because every photo needs a title in the database. */
export const DEFAULT_PORTFOLIO_TITLE = 'Trabajo realizado';

/** The caption a person should read; the stored default says nothing about the photo. */
export function portfolioCaption(title: string | null): string | null {
  const clean = title?.trim() ?? '';
  return clean && clean !== DEFAULT_PORTFOLIO_TITLE ? clean : null;
}

export function validatePortfolioCaption(value: string) {
  const caption = value.trim();
  if (caption && Array.from(caption).length < 3) return { ok: false as const, error: 'Escribe al menos 3 caracteres o déjala vacía.' };
  if (Array.from(caption).length > MAX_PORTFOLIO_CAPTION) return { ok: false as const, error: `Usa hasta ${MAX_PORTFOLIO_CAPTION} caracteres.` };
  return { ok: true as const, title: caption || DEFAULT_PORTFOLIO_TITLE };
}

export function nextPortfolioSortOrder(items: { sort_order: number }[]) {
  return items.reduce((highest, item) => Math.max(highest, item.sort_order), -1) + 1;
}
