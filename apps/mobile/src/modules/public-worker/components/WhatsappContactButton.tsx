import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { ErrorMessage } from '@/components/ui/Typography';
import { spacing } from '@/constants/theme';
import {
  openWhatsappChat,
  WHATSAPP_OPEN_FAILED_MESSAGE,
  whatsappPhoneDigits,
} from '@/modules/public-worker/whatsapp-contact';

/** Hidden when the worker has no usable WhatsApp/phone number. */
export function WhatsappContactButton({ phone, workerName }: { phone: string | null | undefined; workerName: string }) {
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
      <AppButton
        icon="chat"
        label={`Escribir a ${workerName} por WhatsApp`}
        loading={opening}
        variant="secondary"
        onPress={() => void open()}
      />
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
});
