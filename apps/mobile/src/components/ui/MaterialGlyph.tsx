import { loadAsync, type FontSource } from 'expo-font';
import type { AndroidSymbol } from 'expo-symbols';
import materialFont from 'expo-symbols/androidWeights/regular';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Same Material Symbols glyphs that expo-symbols draws on Android. expo-symbols lets the
 * glyph follow the system font scale inside a fixed box, which clipped every icon on phones
 * with large text. This renderer keeps the glyph at a fixed dp size.
 */
export const materialGlyphCodes: Partial<Record<AndroidSymbol, number>> = {
  account_circle: 59475,
  chevron_left: 58827,
  work: 59641,
  calendar_month: 60364,
  verified: 61302,
  chat: 57527,
  check_circle: 59500,
  close: 58829,
  fullscreen_exit: 58833,
  chevron_right: 58828,
  article: 61250,
  edit: 58313,
  error: 57344,
  fullscreen: 58832,
  visibility: 59636,
  visibility_off: 59637,
  filter_list: 57682,
  favorite: 59517,
  favorite_border: 59518,
  help: 59527,
  home: 59530,
  info: 59534,
  image: 58356,
  lock: 59543,
  location_on: 57544,
  logout: 59834,
  mail: 57688,
  my_location: 58716,
  notifications: 59380,
  payments: 61283,
  add: 57669,
  refresh: 58837,
  flag: 57683,
  description: 59507,
  send: 57699,
  shield: 59872,
  search: 59574,
  star: 59448,
  star_border: 59450,
  schedule: 59573,
  delete: 59506,
  handyman: 61707,
};

let fontReady = false;

export function MaterialGlyph({ code, color, size }: { code: number; color: string; size: number }) {
  const [loaded, setLoaded] = useState(fontReady);
  const glyph = String.fromCharCode(code);

  useEffect(() => {
    if (fontReady) return;
    let active = true;
    loadAsync({ [materialFont.name]: { uri: materialFont.font, testString: glyph } as FontSource })
      .then(() => { fontReady = true; if (active) setLoaded(true); })
      .catch(() => { /* The empty box keeps the layout stable. */ });
    return () => { active = false; };
  }, [glyph]);

  return (
    <View importantForAccessibility="no-hide-descendants" style={[styles.box, { width: size, height: size }]} testID="app-icon">
      {loaded ? (
        <Text
          allowFontScaling={false}
          maxFontSizeMultiplier={1}
          style={[styles.glyph, { fontFamily: materialFont.name, color, fontSize: size, lineHeight: size }]}
        >
          {glyph}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  glyph: { letterSpacing: 0 },
});
