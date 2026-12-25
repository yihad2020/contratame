import { fireEvent, render } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { RequestLocationPicker } from '@/modules/service-request/components/RequestLocationPicker.native';

const mockAnimate = jest.fn();
const mockMounted = jest.fn();
jest.mock('@/lib/maps-config', () => ({ hasGoogleMapsConfiguration: () => true }));
jest.mock('react-native-maps', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const MapView = ({ ref, ...props }: { ref?: unknown; children?: unknown }) => {
    React.useImperativeHandle(ref, () => ({ animateToRegion: mockAnimate }));
    React.useEffect(() => { mockMounted(); }, []);
    return <View {...props} testID="map">{props.children as never}</View>;
  };
  return { __esModule: true, default: MapView, Marker: (props: object) => <View {...props} testID="marker" /> };
});

const start = { latitude: -17.78, longitude: -63.18 };
const gps = { latitude: -17.75, longitude: -63.2 };
function Harness() {
  const [coordinate, setCoordinate] = useState<typeof start | null>(null);
  return (
    <>
      <RequestLocationPicker coordinate={coordinate ?? start} onChange={setCoordinate} selected={coordinate !== null} />
      <Text onPress={() => setCoordinate({ ...gps })}>GPS</Text>
    </>
  );
}

jest.setTimeout(30000);
describe('IMP-073 job location map', () => {
  beforeEach(() => jest.clearAllMocks());

  test('a tap moves the marker without moving the camera or remounting the map', async () => {
    const screen = await render(<Harness />);
    const tapped = { latitude: -17.79, longitude: -63.17 };
    await fireEvent(screen.getByTestId('map'), 'press', { nativeEvent: { coordinate: tapped } });
    expect(screen.getByTestId('marker').props.coordinate).toEqual(tapped);
    expect(mockAnimate).not.toHaveBeenCalled();
    expect(mockMounted).toHaveBeenCalledTimes(1);
    const map = screen.getByTestId('map').props;
    expect(map.initialRegion).toEqual(expect.objectContaining({ latitudeDelta: 0.08 }));
    expect(map.region).toBeUndefined();
  });

  test('choosing the current location recentres the map every time', async () => {
    const screen = await render(<Harness />);
    await fireEvent.press(screen.getByText('GPS'));
    expect(mockAnimate).toHaveBeenLastCalledWith(expect.objectContaining(gps), expect.any(Number));
    await fireEvent.press(screen.getByText('GPS'));
    expect(mockAnimate).toHaveBeenCalledTimes(2);
    expect(mockMounted).toHaveBeenCalledTimes(1);
  });
});
