import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useRecording } from '@/lib/recording';
import { useSupabase } from '@/lib/supabase';

export default function RecordScreen() {
  const { isRecording, durationSec, startRecording, stopRecording, isUploading, setUploading } = useRecording();
  const { uploadAndCreateMeeting } = useSupabase();
  const [error, setError] = useState<string | null>(null);

  const handleStart = useCallback(async () => {
    setError(null);
    try {
      await startRecording();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to start recording';
      setError(message);
      Alert.alert('Recording error', message);
    }
  }, [startRecording]);

  const handleStop = useCallback(async () => {
    setError(null);
    try {
      const uri = await stopRecording();
      if (uri) {
        setUploading(true);
        try {
          await uploadAndCreateMeeting(uri);
          Alert.alert(
            'Uploaded',
            "Processing your recording. You'll get a push notification when the transcript and summary are ready."
          );
        } finally {
          setUploading(false);
        }
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to stop or upload';
      setError(message);
      Alert.alert('Error', message);
    }
  }, [stopRecording, uploadAndCreateMeeting, setUploading]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>
          {isRecording ? 'Recording…' : 'Tap to record'}
        </Text>
        {isRecording && (
          <Text style={styles.timer}>{formatTime(durationSec)}</Text>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
        {isUploading && (
          <View style={styles.uploadRow}>
            <ActivityIndicator color="#6366f1" />
            <Text style={styles.uploadText}>Uploading…</Text>
          </View>
        )}
        <TouchableOpacity
          style={[styles.button, isRecording ? styles.buttonStop : styles.buttonStart]}
          onPress={isRecording ? handleStop : handleStart}
          disabled={isUploading}
        >
          <Text style={styles.buttonText}>
            {isUploading ? 'Uploading…' : isRecording ? 'Stop' : 'Start recording'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1a',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    color: '#f1f5f9',
    marginBottom: 12,
  },
  timer: {
    fontSize: 42,
    fontWeight: '600',
    color: '#6366f1',
    marginBottom: 24,
  },
  error: {
    color: '#f87171',
    marginBottom: 12,
  },
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  uploadText: {
    color: '#94a3b8',
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    minWidth: 200,
    alignItems: 'center',
  },
  buttonStart: {
    backgroundColor: '#6366f1',
  },
  buttonStop: {
    backgroundColor: '#dc2626',
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
