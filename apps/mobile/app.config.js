const appJson = require('./app.json');

module.exports = () => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  const expo = appJson.expo;

  return {
    ...expo,
    plugins: [
      ...expo.plugins,
      ...(googleMapsApiKey
        ? [[
            'react-native-maps',
            { androidGoogleMapsApiKey: googleMapsApiKey },
          ]]
        : []),
    ],
    extra: {
      ...expo.extra,
      googleMapsConfigured: Boolean(googleMapsApiKey),
    },
  };
};
