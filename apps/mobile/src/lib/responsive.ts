import { sizing } from '@/constants/theme';

/** Upper bound for the system font scale. Larger values broke words and clipped layouts. */
export const MAX_FONT_SCALE = 1.2;
/** Headings are already large, so they grow less. */
export const MAX_HEADING_FONT_SCALE = 1.1;
export const HEADING_MIN_FONT_SIZE = 20;
const REFERENCE_WIDTH = 390;

export function fontScaleCap(fontSize?: number): number {
  return fontSize !== undefined && fontSize >= HEADING_MIN_FONT_SIZE ? MAX_HEADING_FONT_SCALE : MAX_FONT_SCALE;
}

export function effectiveFontScale(fontScale: number, cap = MAX_FONT_SCALE): number {
  return Number.isFinite(fontScale) && fontScale > 0 ? Math.min(fontScale, cap) : 1;
}

/** Headings shrink gently on phones narrower than the reference width. */
export function headingScale(width: number): number {
  if (!width || width >= REFERENCE_WIDTH) return 1;
  return Math.max(0.88, 1 - ((REFERENCE_WIDTH - width) / REFERENCE_WIDTH) * 0.65);
}

export function screenContentWidth(width: number): number {
  return Math.max(0, Math.min(width, sizing.screenMaxWidth) - sizing.screenPadding * 2);
}

function charWidth(char: string): number {
  if (/[iíìjltfIÍ.,:;!'¡|]/.test(char)) return 0.32;
  if (/[mwMW]/.test(char)) return 0.92;
  if (/[A-ZÁÉÍÓÚÑ]/.test(char)) return 0.7;
  if (char === ' ') return 0.28;
  if (/[rsz]/.test(char)) return 0.48;
  return 0.59;
}

/** Conservative width in em of a semibold system-font string. */
export function estimateTextEm(text: string): number {
  let total = 0;
  for (const char of text) total += charWidth(char);
  return total;
}

/**
 * Largest font size (in dp, before any system scaling) at which the longest word of every
 * label fits in `availableWidth`. Computed here because Android ignores `minimumFontScale`.
 */
export function fitFontSize(labels: string[], availableWidth: number, options: {
  max: number;
  min?: number;
  wholeLine?: boolean;
}): number {
  const { max, min = 9, wholeLine = false } = options;
  const pieces = labels.flatMap((label) => (wholeLine ? [label] : label.split(/\s+/)));
  const widest = Math.max(0, ...pieces.map((piece) => estimateTextEm(piece)));
  if (!widest || availableWidth <= 0) return max;
  const fitted = Math.floor((availableWidth / widest) * 2) / 2;
  return Math.max(min, Math.min(max, fitted));
}
