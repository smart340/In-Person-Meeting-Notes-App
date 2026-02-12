import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useNotificationSetup } from '@/lib/notifications';
import { ensureSession } from '@/lib/supabase';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useNotificationSetup();
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    ensureSession()
      .then(() => SplashScreen.hideAsync())
      .catch((err) => {
        setSetupError(err instanceof Error ? err.message : 'Setup failed');
        SplashScreen.hideAsync();
      });
  }, []);

  if (setupError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Setup required</Text>
        <Text style={styles.errorText}>{setupError}</Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="meeting/[id]" options={{ headerShown: true, title: 'Meeting' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f0f1a',
    padding: 24,
  },
  errorTitle: {
    color: '#f87171',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  errorText: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
  },
});
