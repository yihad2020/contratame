import { useFonts } from 'expo-font';
import { useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, sizing, spacing } from '@/constants/theme';

/**
 * IMP-033: sign-in greeting. The waving Contrátame! bear "says" the title in a
 * speech bubble that reuses the wordmark typography (Montserrat Black, the
 * closest open font to the logo lettering) and the wordmark navy/green.
 */
export const wordmarkColors = { navy: '#003274', green: '#0AA823' } as const;
export const wordmarkFontFamily = 'Montserrat-Black';

export function WelcomeBearHeader({ title = 'Bienvenido de nuevo' }: { title?: string }) {
  const [fontLoaded] = useFonts({ [wordmarkFontFamily]: require('../../../assets/fonts/Montserrat-Black.ttf') });
  const fontStyle = fontLoaded ? styles.wordmarkFont : styles.fallbackFont;
  // «¡Bienvenido / de nuevo!»: break after the first word so the bubble reads like the wordmark.
  const [firstWord, ...others] = title.split(' ');
  const rest = others.join(' ');
  // Shrink only when the bubble is too narrow for the longest line (small phones); no ellipsis.
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const bearWidth = compact ? BEAR_WIDTH_COMPACT : BEAR_WIDTH;
  const bubblePadding = compact ? spacing.sm : spacing.md;
  const [measuredWidth, setMeasuredWidth] = useState(0);
  // Estimate before the first layout pass so the title never flashes oversized.
  const estimatedWidth = Math.min(width, sizing.screenMaxWidth) - sizing.screenPadding * 2 - spacing.xl * 2 - bearWidth - TAIL_WIDTH;
  const bubbleTextWidth = (measuredWidth || estimatedWidth) - bubblePadding * 2 - 2;
  const longest = Math.max(firstWord.length + 1, rest.length + 1);
  const fontSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.floor(bubbleTextWidth / (longest * WIDTH_PER_CHAR))));

  return (
    <View accessibilityRole="header" accessible accessibilityLabel={`¡${title}!`} style={styles.row}>
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        source={require('../../../assets/images/brand/contratame-bear-welcome.png')}
        style={[styles.bear, { width: bearWidth, height: bearWidth * (830 / 1002) }]}
        testID="welcome-bear"
      />
      <View style={styles.bubbleWrap}>
        <View style={styles.tail} />
        <View
          onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}
          style={[styles.bubble, { paddingHorizontal: bubblePadding }]}
        >
          {/* The size is computed from the available width, so the system font scale must not enlarge it. */}
          <Text allowFontScaling={false} style={[styles.title, fontStyle, { fontSize, lineHeight: Math.round(fontSize * 1.2) }]}>
            <Text style={styles.accent}>¡</Text>
            {firstWord}
            {rest ? `\n${rest}` : null}
            <Text style={styles.accent}>!</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}

const BEAR_WIDTH = 116;
const BEAR_WIDTH_COMPACT = 96;
const TAIL_WIDTH = 12;
const MAX_FONT_SIZE = 22;
const MIN_FONT_SIZE = 12;
/** Average Montserrat Black advance per character (in em) for the greeting, measured from the font. */
const WIDTH_PER_CHAR = 0.6;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  bear: { width: BEAR_WIDTH, height: BEAR_WIDTH * (830 / 1002), marginLeft: -spacing.xs },
  bubbleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  tail: {
    width: 0,
    height: 0,
    borderTopWidth: 8,
    borderBottomWidth: 8,
    borderRightWidth: 12,
    borderTopColor: colors.transparent,
    borderBottomColor: colors.transparent,
    borderRightColor: colors.primarySoft,
  },
  bubble: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
  },
  title: { color: wordmarkColors.navy },
  wordmarkFont: { fontFamily: wordmarkFontFamily, letterSpacing: -0.6 },
  fallbackFont: { fontFamily: 'sans-serif-condensed', fontWeight: '900', letterSpacing: -0.4 },
  accent: { color: wordmarkColors.green },
});
