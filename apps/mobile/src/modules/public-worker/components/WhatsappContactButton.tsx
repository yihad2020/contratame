import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';

import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing } from '@/constants/theme';
import {
  openWhatsappChat,
  WHATSAPP_OPEN_FAILED_MESSAGE,
  whatsappPhoneDigits,
} from '@/modules/public-worker/whatsapp-contact';

const whatsappCtaImage = require('../../../../assets/images/whatsapp-contact-cta.png');

/** Hidden when the worker has no usable WhatsApp/phone number. */
export function WhatsappContactButton({
  phone,
  workerName,
}: {
  phone: string | null | undefined;
  workerName: string;
}) {
  const digits = whatsappPhoneDigits(phone);
  const [opening, setOpening] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  if (!digits) return null;

  async function open() {
    if (!digits || opening) return;
    setOpening(true);
    setFailure(null);
    const opened = await openWhatsappChat(digits);
    if (!opened) setFailure(WHATSAPP_OPEN_FAILED_MESSAGE);
    setOpening(false);
  }

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityHint="Abre una conversación directa en WhatsApp."
        accessibilityLabel={`Contactar a ${workerName} por WhatsApp`}
        accessibilityRole="button"
        accessibilityState={{ busy: opening, disabled: opening }}
        disabled={opening}
        style={({ pressed }) => [
          styles.pressable,
          pressed && !opening && styles.pressed,
          opening && styles.disabled,
        ]}
        testID="whatsapp-contact-button"
        onPress={() => void open()}
      >
        <Image
          accessible={false}
          resizeMode="contain"
          source={whatsappCtaImage}
          style={styles.ctaImage}
        />
        {opening ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={colors.white} size="small" />
          </View>
        ) : null}
      </Pressable>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  pressable: {
    width: '100%',
    maxWidth: 360,
    minHeight: sizing.touchTarget,
    aspectRatio: 960 / 168,
    borderRadius: radii.lg,
    overflow: 'hidden',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.72,
  },
  ctaImage: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(20, 34, 55, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
