import type { Ref } from 'react';
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  useWindowDimensions,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { fontScaleCap, HEADING_MIN_FONT_SIZE, headingScale, MAX_FONT_SCALE } from '@/lib/responsive';

/**
 * App-wide replacements for React Native's Text and TextInput. React 19 ignores
 * `defaultProps`, so the font-scale cap lives here and every screen imports these.
 */
export function Text({ maxFontSizeMultiplier, style, ...props }: TextProps & { ref?: Ref<NativeText> }) {
  const flat = StyleSheet.flatten(style);
  const fontSize = flat?.fontSize;
  const cap = maxFontSizeMultiplier ?? fontScaleCap(fontSize);
  if (fontSize !== undefined && fontSize >= HEADING_MIN_FONT_SIZE && props.allowFontScaling !== false) {
    return <HeadingText {...props} fontSize={fontSize} lineHeight={flat?.lineHeight} maxFontSizeMultiplier={cap} style={style} />;
  }
  return <NativeText {...props} maxFontSizeMultiplier={cap} style={style} />;
}

/** Only headings subscribe to the window width. */
function HeadingText({ fontSize, lineHeight, style, ...props }: TextProps & { ref?: Ref<NativeText>; fontSize: number; lineHeight?: number }) {
  const { width } = useWindowDimensions();
  const scale = headingScale(width);
  const resolved = scale < 1
    ? [style, {
      fontSize: Math.round(fontSize * scale),
      ...(lineHeight ? { lineHeight: Math.round(lineHeight * scale) } : null),
    }]
    : style;
  return <NativeText {...props} style={resolved} />;
}

export function TextInput({ maxFontSizeMultiplier = MAX_FONT_SCALE, ...props }: TextInputProps & { ref?: Ref<NativeTextInput> }) {
  return <NativeTextInput {...props} maxFontSizeMultiplier={maxFontSizeMultiplier} />;
}
