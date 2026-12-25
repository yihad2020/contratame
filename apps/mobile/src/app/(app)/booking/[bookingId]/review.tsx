import { useLocalSearchParams } from 'expo-router';

import { BookingReviewScreen } from '@/modules/review/screens/BookingReviewScreen';

export default function BookingReviewRoute() {
  const { bookingId, rating } = useLocalSearchParams<{ bookingId?: string | string[]; rating?: string | string[] }>();
  return <BookingReviewScreen bookingIdParam={bookingId} ratingParam={rating} />;
}
