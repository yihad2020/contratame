import { render } from '@testing-library/react-native';

import { AvailabilityPill } from '@/modules/worker-summary/components/AvailabilityPill';

const availability = [1, 2, 3, 4, 5].map((day_of_week) => ({ day_of_week, start_time: '08:00', end_time: '18:00' }));

test('IMP-071 says whether the worker is available and the hours', async () => {
  const screen = await render(<AvailabilityPill summary={{ isAvailableToday: true, availability }} />);
  expect(screen.getByText('Disponible hoy')).toBeTruthy();
  expect(screen.getByText('Lun–Vie · 08:00–18:00')).toBeTruthy();
  await screen.rerender(<AvailabilityPill summary={{ isAvailableToday: false, availability: [] }} />);
  expect(screen.getByText('No disponible hoy')).toBeTruthy();
});

test('IMP-071 shows nothing when the worker published nothing', async () => {
  const screen = await render(<AvailabilityPill summary={{ isAvailableToday: null, availability: [] }} />);
  expect(screen.queryByTestId('availability-pill')).toBeNull();
  await screen.rerender(<AvailabilityPill summary={undefined} />);
  expect(screen.queryByTestId('availability-pill')).toBeNull();
});
