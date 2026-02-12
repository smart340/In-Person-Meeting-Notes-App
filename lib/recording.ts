import { useState, useCallback, useRef } from 'react';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

const RECORDING_OPTIONS: Audio.RecordingOptions = {
  android: {
    extension: '.m4a',
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 128000,
  },
  ios: {
    extension: '.m4a',
    outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 128000,
  },
  web: {},
};

export function useRecording() {
  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = useCallback(async () => {
    await Audio.requestPermissionsAsync();
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: false,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
    const { recording } = await Audio.Recording.createAsync(RECORDING_OPTIONS);
    recordingRef.current = recording;
    setIsRecording(true);
    setDurationSec(0);
    setRecordingUri(null);
    intervalRef.current = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
  }, []);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    const rec = recordingRef.current;
    if (!rec || !isRecording) return null;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    await rec.stopAndUnloadAsync();
    const uri = rec.getURI();
    recordingRef.current = null;
    setIsRecording(false);
    if (uri) setRecordingUri(uri);
    return uri;
  }, [isRecording]);

  const setUploading = useCallback((v: boolean) => {
    setIsUploading(v);
  }, []);

  return {
    isRecording,
    durationSec,
    recordingUri,
    isUploading,
    startRecording,
    stopRecording,
    setUploading,
  };
}
