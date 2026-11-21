import { useFonts } from 'expo-font';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing } from '@/constants/theme';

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
  const [bubbleTextWidth, setBubbleTextWidth] = useState(0);
  const longest = Math.max(firstWord.length + 1, rest.length + 1);
  const fontSize = bubbleTextWidth ? Math.min(MAX_FONT_SIZE, Math.floor(bubbleTextWidth / (longest * WIDTH_PER_CHAR))) : MAX_FONT_SIZE;

  return (
    <View accessibilityRole="header" accessible accessibilityLabel={`¡${title}!`} style={styles.row}>
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        source={require('../../../assets/images/brand/contratame-bear-welcome.png')}
        style={styles.bear}
        testID="welcome-bear"
      />
      <View style={styles.bubbleWrap}>
        <View style={styles.tail} />
        <View
          onLayout={(event) => setBubbleTextWidth(event.nativeEvent.layout.width - spacing.md * 2)}
          style={styles.bubble}
        >
          <Text style={[styles.title, fontStyle, { fontSize, lineHeight: Math.round(fontSize * 1.2) }]}>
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
const MAX_FONT_SIZE = 22;
/** Average Montserrat Black advance per character (in em) for the greeting, measured from the font. */
const WIDTH_PER_CHAR = 0.58;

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
