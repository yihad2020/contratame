import { router } from 'expo-router';
import { Image, Pressable, StyleSheet } from 'react-native';

const helpBear = require('../../../assets/images/brand/contratame-bear-help-v1.png');

/** RF-171: branded, non-AI shortcut to the existing help center. */
export function HelpLauncher() {
  return (
    <Pressable
      accessibilityHint="Abre preguntas frecuentes, seguridad, cómo funciona y soporte"
      accessibilityLabel="¿Necesitas ayuda?"
      accessibilityRole="button"
      onPress={() => router.push('/(app)/help' as never)}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      testID="help-launcher"
    >
      <Image accessible={false} resizeMode="contain" source={helpBear} style={styles.image} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: 10,
    bottom: 76,
    zIndex: 20,
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: 88, height: 88 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.96 }] },
});
