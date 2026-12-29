import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { formatChatTime } from '@/modules/chat/chat-model';
import type { ChatMessageView } from '@/modules/chat/types';

export function MessageBubble({
  message,
  ownName,
  ownAvatarPath,
  counterpartName,
  counterpartAvatarPath,
}: {
  message: ChatMessageView;
  ownName: string;
  ownAvatarPath?: string | null;
  counterpartName: string;
  counterpartAvatarPath?: string | null;
}) {
  if (message.message_type === 'system') {
    return (
      <View style={styles.systemBubble}>
        <Text style={styles.systemText}>{message.content}</Text>
        <Text style={styles.systemTime}>{formatChatTime(message.created_at)}</Text>
      </View>
    );
  }
  const avatar = (
    <UserAvatar
      name={message.is_mine ? ownName : counterpartName}
      path={message.is_mine ? ownAvatarPath : counterpartAvatarPath}
      size={30}
      testID={`message-avatar-${message.message_id}`}
    />
  );
  return (
    <View style={[styles.messageRow, message.is_mine ? styles.mineRow : styles.theirRow]}>
      {!message.is_mine ? avatar : null}
      <View style={[styles.bubble, message.is_mine ? styles.mineBubble : styles.theirBubble]}>
        <Text style={[styles.messageText, message.is_mine && styles.mineText]}>{message.content}</Text>
        <Text style={[styles.messageTime, message.is_mine && styles.mineTime]}>{formatChatTime(message.created_at)}</Text>
      </View>
      {message.is_mine ? avatar : null}
    </View>
  );
}

const styles = StyleSheet.create({
  messageRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  mineRow: { justifyContent: 'flex-end' },
  theirRow: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '84%', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.lg },
  mineBubble: { backgroundColor: colors.primary, borderBottomRightRadius: radii.sm },
  theirBubble: { backgroundColor: colors.surfaceMuted, borderBottomLeftRadius: radii.sm },
  messageText: { color: colors.text, ...typography.body },
  mineText: { color: colors.white },
  messageTime: { color: colors.textSecondary, textAlign: 'right', ...typography.caption },
  mineTime: { color: colors.textOnDark },
  systemBubble: { alignSelf: 'center', maxWidth: '90%', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.greenSoft },
  systemText: { color: colors.success, textAlign: 'center', ...typography.caption },
  systemTime: { color: colors.textSecondary, textAlign: 'center', ...typography.caption },
});
