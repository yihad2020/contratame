import { useLocalSearchParams } from 'expo-router';

import { HelpTopicScreen } from '@/modules/legal/screens/HelpTopicScreen';

export default function HelpTopicRoute() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  return <HelpTopicScreen topicParam={topic} />;
}
