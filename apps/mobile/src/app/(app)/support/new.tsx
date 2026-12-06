import { useLocalSearchParams } from 'expo-router';

import { SupportTicketFormScreen } from '@/modules/support/screens/SupportTicketFormScreen';

export default function NewSupportTicketRoute() {
  const params = useLocalSearchParams<{ category?: string; relatedType?: string; relatedId?: string }>();
  return <SupportTicketFormScreen params={params} />;
}
