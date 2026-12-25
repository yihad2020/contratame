import { useLocalSearchParams } from 'expo-router';

import { RequestServiceScreen } from '@/modules/service-request/screens/RequestServiceScreen';

export default function RequestServiceRoute() {
  const { workerId, serviceId, rebook } = useLocalSearchParams<{ workerId?: string | string[]; serviceId?: string; rebook?: string }>();
  return <RequestServiceScreen rebook={rebook === '1'} serviceIdParam={serviceId} workerIdParam={workerId} />;
}

