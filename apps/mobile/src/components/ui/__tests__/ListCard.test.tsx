import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { CardActionBar, CardLinkFooter, InfoChip, ListCard, MetaRow, ServicePhotoBanner } from '@/components/ui/ListCard';

describe('IMP-034 ListCard', () => {
  test('chat-style card: accent stripe, chip, footer link, whole card pressable', async () => {
    const onPress = jest.fn();
    const screen = await render(
      <ListCard accent onPress={onPress}>
        <Text>Miguel R.</Text>
        <InfoChip icon="tools" label="Plomería" />
        <CardLinkFooter linkLabel="Abrir" meta="Hoy · 10:30" />
      </ListCard>,
    );
    expect(screen.getByTestId('list-card-accent')).toBeTruthy();
    expect(screen.getByText('Plomería')).toBeTruthy();
    expect(screen.getByText('Hoy · 10:30')).toBeTruthy();
    await fireEvent.press(screen.getByText('Abrir'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('request-style card: photo banner, meta rows and full-width action', async () => {
    const onPress = jest.fn();
    const screen = await render(
      <ListCard banner={<ServicePhotoBanner />} onPress={onPress}>
        <MetaRow icon="location" label="Equipetrol" />
        <CardActionBar label="Ver detalle" />
      </ListCard>,
    );
    expect(screen.getByTestId('service-photo-banner')).toBeTruthy();
    expect(screen.queryByTestId('list-card-accent')).toBeNull();
    await fireEvent.press(screen.getByText('Ver detalle'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
