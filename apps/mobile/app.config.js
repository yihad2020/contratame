module.exports = ({ config }) => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      './plugins/withReleaseSigning',
      ...(googleMapsApiKey
        ? [[
            'react-native-maps',
            { androidGoogleMapsApiKey: googleMapsApiKey },
          ]]
        : []),
    ],
    extra: {
      ...config.extra,
      googleMapsConfigured: Boolean(googleMapsApiKey),
    },
  };
};
