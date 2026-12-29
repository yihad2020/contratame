import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { Platform } from 'react-native';

import { MaterialGlyph, materialGlyphCodes } from '@/components/ui/MaterialGlyph';
import { colors, sizing } from '@/constants/theme';

export type AppIconName =
  | 'account'
  | 'back'
  | 'briefcase'
  | 'calendar'
  | 'certification'
  | 'chat'
  | 'check'
  | 'close'
  | 'collapse'
  | 'chevronRight'
  | 'document'
  | 'edit'
  | 'error'
  | 'expand'
  | 'eye'
  | 'eyeOff'
  | 'filter'
  | 'heart'
  | 'heartOutline'
  | 'help'
  | 'home'
  | 'info'
  | 'image'
  | 'lock'
  | 'location'
  | 'logout'
  | 'mail'
  | 'myLocation'
  | 'notifications'
  | 'payment'
  | 'plus'
  | 'refresh'
  | 'report'
  | 'requests'
  | 'send'
  | 'shield'
  | 'search'
  | 'star'
  | 'starOutline'
  | 'time'
  | 'trash'
  | 'tools';

const symbols: Record<AppIconName, { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol }> = {
  account: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  back: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  briefcase: { ios: 'briefcase', android: 'work', web: 'work' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  certification: { ios: 'checkmark.seal', android: 'verified', web: 'verified' },
  chat: { ios: 'message', android: 'chat', web: 'chat' },
  check: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  collapse: { ios: 'arrow.down.right.and.arrow.up.left', android: 'fullscreen_exit', web: 'fullscreen_exit' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  document: { ios: 'doc.plaintext', android: 'article', web: 'article' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  error: { ios: 'exclamationmark.triangle', android: 'error', web: 'error' },
  expand: { ios: 'arrow.up.left.and.arrow.down.right', android: 'fullscreen', web: 'fullscreen' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' },
  heart: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  heartOutline: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
  help: { ios: 'questionmark.circle', android: 'help', web: 'help' },
  home: { ios: 'house', android: 'home', web: 'home' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  image: { ios: 'photo', android: 'image', web: 'image' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  location: { ios: 'location', android: 'location_on', web: 'location_on' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  myLocation: { ios: 'location.fill', android: 'my_location', web: 'my_location' },
  notifications: { ios: 'bell', android: 'notifications', web: 'notifications' },
  payment: { ios: 'banknote', android: 'payments', web: 'payments' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  report: { ios: 'flag', android: 'flag', web: 'flag' },
  requests: { ios: 'doc.text', android: 'description', web: 'description' },
  send: { ios: 'paperplane', android: 'send', web: 'send' },
  shield: { ios: 'checkmark.shield', android: 'shield', web: 'shield' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  starOutline: { ios: 'star', android: 'star_border', web: 'star_border' },
  time: { ios: 'clock', android: 'schedule', web: 'schedule' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  tools: { ios: 'hammer', android: 'handyman', web: 'handyman' },
};

export function AppIcon({ name, color = colors.primary, size = sizing.iconMd }: { name: AppIconName; color?: string; size?: number }) {
  const code = materialGlyphCodes[symbols[name].android];
  if (Platform.OS === 'android' && code !== undefined) return <MaterialGlyph code={code} color={color} size={size} />;
  return <SymbolView name={symbols[name]} tintColor={color} size={size} />;
}

/** Exposed for the test that keeps the Android glyph table complete. */
export const appIconSymbols = Object.values(symbols).map((symbol) => symbol.android);
