import { useLocalSearchParams } from 'expo-router';

import { SupportTicketDetailScreen } from '@/modules/support/screens/SupportTicketDetailScreen';

export default function SupportTicketRoute() {
  const { ticketId, created } = useLocalSearchParams<{ ticketId?: string; created?: string }>();
  return <SupportTicketDetailScreen created={created === '1'} ticketParam={ticketId} />;
}
