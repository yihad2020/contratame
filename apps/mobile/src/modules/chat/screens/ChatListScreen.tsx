import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { CardLinkFooter, ListCard } from '@/components/ui/ListCard';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useContextAvatarPaths } from '@/modules/avatar/use-context-avatars';
import { chatFailureMessage } from '@/modules/chat/chat-errors';
import {
  formatChatActivity,
  mergeConversationPages,
  messagePreview,
  nextConversationCursor,
} from '@/modules/chat/chat-model';
import { CHAT_LIST_PAGE_SIZE, listMyConversations } from '@/modules/chat/chat-service';
import type { ChatConversationListItem } from '@/modules/chat/types';

export function ChatListScreen() {
  const [items, setItems] = useState<ChatConversationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pageFailure, setPageFailure] = useState<string | null>(null);
  const requestRef = useRef(0);
  const avatarPaths = useContextAvatarPaths('conversation', items.map((item) => item.conversation_id));

  const load = useCallback(async (reset: boolean, cursor = null as ReturnType<typeof nextConversationCursor>) => {
    const request = ++requestRef.current;
    if (reset) { setLoading(true); setFailure(null); }
    else { setLoadingPage(true); setPageFailure(null); }
    try {
      const page = await listMyConversations(reset ? null : cursor);
      if (request !== requestRef.current) return;
      setItems((current) => reset ? page : mergeConversationPages(current, page));
      setHasMore(page.length === CHAT_LIST_PAGE_SIZE);
    } catch (cause) {
      if (request !== requestRef.current) return;
      const message = chatFailureMessage(cause);
      if (reset) setFailure(message); else setPageFailure(message);
    } finally {
      if (request === requestRef.current) {
        if (reset) setLoading(false); else setLoadingPage(false);
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load(true);
    return () => { requestRef.current += 1; };
  }, [load]));

  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="chat" />}
      header={<MarketplaceHeader brand title="Chat" subtitle="Conversaciones vinculadas a tus solicitudes reales." />}
    >
      {loading && items.length === 0 ? (
        <View accessibilityRole="progressbar" style={styles.state}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Cargando conversaciones…</Text>
        </View>
      ) : null}
      {failure ? (
        <View style={styles.state}>
          <ErrorMessage>{failure}</ErrorMessage>
          <AppButton label="Reintentar" onPress={() => void load(true)} />
        </View>
      ) : null}
      {!loading && !failure && items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><AppIcon name="chat" size={sizing.iconLg} /></View>
          <Text style={styles.emptyTitle}>Aún no tienes conversaciones</Text>
          <Text style={styles.muted}>El chat aparece cuando envías o recibes una solicitud directa de servicio.</Text>
          <AppButton label="Ver solicitudes" variant="secondary" onPress={() => router.push('/(app)/requests' as never)} />
        </View>
      ) : null}
      <View style={styles.list}>
        {items.map((item) => <ConversationCard avatarPath={avatarPaths[item.conversation_id]} key={item.conversation_id} item={item} />)}
      </View>
      {pageFailure ? (
        <View style={styles.feedback}>
          <ErrorMessage>{pageFailure}</ErrorMessage>
          <AppButton label="Reintentar página" variant="secondary" onPress={() => void load(false, nextConversationCursor(items))} />
        </View>
      ) : null}
      {hasMore ? <AppButton label="Cargar más" variant="secondary" loading={loadingPage} onPress={() => void load(false, nextConversationCursor(items))} /> : null}
    </Screen>
  );
}

function ConversationCard({ item, avatarPath }: { item: ChatConversationListItem; avatarPath?: string }) {
  const active = item.conversation_status === 'active';
  return (
    <ListCard
      accent={active}
      accessibilityLabel={`Abrir conversación con ${item.counterpart_display_name} sobre ${item.service_title}`}
      onPress={() => router.push({ pathname: '/(app)/chat/[conversationId]', params: { conversationId: item.conversation_id } } as never)}
    >
      <View style={styles.cardTop}>
        <UserAvatar name={item.counterpart_display_name} path={avatarPath} size={sizing.touchTarget} />
        <View style={styles.cardCopy}>
          <Text numberOfLines={1} style={styles.name}>{item.counterpart_display_name}</Text>
          <Text numberOfLines={1} style={styles.serviceTitle}>{item.service_title}</Text>
        </View>
        <StatusBadge label={active ? 'Activa' : 'Cerrada'} tone={active ? 'success' : 'danger'} />
      </View>
      <Text numberOfLines={2} style={styles.preview}>{messagePreview(item)}</Text>
      <CardLinkFooter linkLabel="Abrir" meta={formatChatActivity(item.activity_at)} />
    </ListCard>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.xl },
  state: { minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  empty: { minHeight: 260, justifyContent: 'center', gap: spacing.md, padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  emptyIcon: { width: 58, height: 58, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  emptyTitle: { color: colors.navy, textAlign: 'center', ...typography.title },
  muted: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  list: { gap: spacing.md },
  feedback: { gap: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardCopy: { flex: 1, gap: spacing.xs },
  name: { color: colors.navy, ...typography.section, fontWeight: '800' },
  serviceTitle: { color: colors.primary, ...typography.caption, fontWeight: '700' },
  preview: { color: colors.text, ...typography.body },
});

