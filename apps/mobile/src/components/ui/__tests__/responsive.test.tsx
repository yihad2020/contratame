import { render } from '@testing-library/react-native';

import { appIconSymbols } from '@/components/ui/AppIcon';
import { Text, TextInput } from '@/components/ui/AppText';
import { MaterialGlyph, materialGlyphCodes } from '@/components/ui/MaterialGlyph';
import {
  effectiveFontScale,
  estimateTextEm,
  fitFontSize,
  headingScale,
  MAX_FONT_SCALE,
  MAX_HEADING_FONT_SCALE,
  screenContentWidth,
} from '@/lib/responsive';

jest.mock('expo-font', () => ({ loadAsync: jest.fn(() => Promise.resolve()) }));

describe('responsive text and icons', () => {
  test('caps the system font scale for body text, headings and inputs', async () => {
    const screen = await render(<>
      <Text style={{ fontSize: 15 }}>Cuerpo</Text>
      <Text style={{ fontSize: 28, lineHeight: 32 }}>Título</Text>
      <TextInput accessibilityLabel="Campo" />
    </>);
    expect(screen.getByText('Cuerpo').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
    expect(screen.getByText('Título').props.maxFontSizeMultiplier).toBe(MAX_HEADING_FONT_SCALE);
    expect(screen.getByLabelText('Campo').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
    expect(effectiveFontScale(2)).toBe(MAX_FONT_SCALE);
  });

  test('every icon has a glyph that ignores the font scale', async () => {
    for (const symbol of appIconSymbols) expect(materialGlyphCodes[symbol]).toEqual(expect.any(Number));
    const code = materialGlyphCodes.work as number;
    const screen = await render(<MaterialGlyph code={code} color="#000000" size={26} />);
    const glyph = await screen.findByText(String.fromCharCode(code), { includeHiddenElements: true });
    expect(glyph.props.allowFontScaling).toBe(false);
  });

  test('fits the longest word inside narrow columns', () => {
    const labels = ['Electricidad', 'Carpintería', 'Construcción'];
    for (const width of [320, 360, 412]) {
      const cell = (screenContentWidth(width) - 24) / 4;
      const size = fitFontSize(labels, cell, { max: 13 });
      expect(estimateTextEm('Construcción') * size).toBeLessThanOrEqual(cell);
    }
    expect(fitFontSize(['Pintura'], 300, { max: 13 })).toBe(13);
    expect(headingScale(412)).toBe(1);
    expect(headingScale(320)).toBeLessThan(1);
  });
});
