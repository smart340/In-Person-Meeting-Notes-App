import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as FileSystem from 'expo-file-system';
import { registerForPushNotificationsAsync } from './notifications';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL ?? '';

function assertEnv(): void {
  const missing: string[] = [];
  if (!supabaseUrl || supabaseUrl.includes('xxxx')) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!supabaseAnonKey || supabaseAnonKey.length < 50) missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  if (!backendUrl) missing.push('EXPO_PUBLIC_BACKEND_URL');
  if (missing.length > 0) {
    throw new Error(
      `Missing or placeholder env: ${missing.join(', ')}. Copy .env.example to .env and set your Supabase URL, anon key, and backend URL.`
    );
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function ensureSession(): Promise<void> {
  assertEnv();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    throw new Error(
      `Sign-in failed: ${error.message}. Enable "Anonymous" sign-in in Supabase Dashboard → Authentication → Providers.`
    );
  }
}

export type Meeting = {
  id: string;
  user_id: string;
  audio_url: string | null;
  status: 'pending' | 'processed';
  transcript: string | null;
  summary: string | null;
  created_at: string;
};

const BUCKET = 'recordings';

export function useSupabase() {
  const uploadAndCreateMeeting = async (localUri: string): Promise<void> => {
    assertEnv();
    let user = (await supabase.auth.getUser()).data?.user ?? (await supabase.auth.getSession()).data.session?.user;
    if (!user) {
      await ensureSession();
      user = (await supabase.auth.getUser()).data?.user ?? (await supabase.auth.getSession()).data.session?.user;
    }
    if (!user) {
      throw new Error(
        'Not signed in. Check .env has EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, and enable Anonymous sign-in in Supabase → Authentication → Providers.'
      );
    }

    const fileName = `${user.id}/${Date.now()}.m4a`;
    const file = await FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(fileName, decodeUint8Array(file), {
      contentType: 'audio/mp4',
      upsert: false,
    });
    if (uploadError) throw new Error(uploadError.message);

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
    const audioUrl = urlData.publicUrl;

    const { data: meeting, error: insertError } = await supabase
      .from('meetings')
      .insert({
        user_id: user.id,
        audio_url: audioUrl,
        status: 'pending',
      })
      .select('id')
      .single();
    if (insertError || !meeting) throw new Error(insertError?.message ?? 'Failed to create meeting');

    const pushToken = await registerForPushNotificationsAsync();
    const response = await fetch(`${backendUrl}/process-meeting`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audio_url: audioUrl,
        meeting_id: meeting.id,
        push_token: pushToken ?? undefined,
      }),
    });
    if (!response.ok) {
      const err = await response.text();
      throw new Error(err || 'Backend processing failed');
    }
  };

  const getMeetings = async (): Promise<Meeting[]> => {
    const { data, error } = await supabase
      .from('meetings')
      .select('id, user_id, audio_url, status, transcript, summary, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as Meeting[];
  };

  const getMeetingById = async (id: string): Promise<Meeting | null> => {
    const { data, error } = await supabase
      .from('meetings')
      .select('id, user_id, audio_url, status, transcript, summary, created_at')
      .eq('id', id)
      .single();
    if (error || !data) return null;
    return data as Meeting;
  };

  return { uploadAndCreateMeeting, getMeetings, getMeetingById };
}

function decodeUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
