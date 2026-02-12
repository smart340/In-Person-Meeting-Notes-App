import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { supabase, type Meeting } from '@/lib/supabase';

export default function MeetingDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : params.id?.[0] ?? '';
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMeeting = useCallback(async () => {
    if (!id) return;
    try {
      const { data, error } = await supabase
        .from('meetings')
        .select('id, user_id, audio_url, status, transcript, summary, created_at')
        .eq('id', id)
        .single();
      setMeeting(error || !data ? null : (data as Meeting));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      setLoading(true);
      fetchMeeting();
    }, [id, fetchMeeting])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchMeeting();
  }, [fetchMeeting]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!meeting) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>Meeting not found</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
      }
    >
      {meeting.status === 'pending' && (
        <Text style={styles.pending}>Transcript is being generated. Pull to refresh or wait for the notification.</Text>
      )}
      {meeting.status === 'processed' && !meeting.transcript && !meeting.summary && (
        <Text style={styles.pending}>Content not loaded. Pull down to refresh.</Text>
      )}
      <View style={styles.section}>
        <Text style={styles.label}>Summary</Text>
        <Text style={styles.body}>{meeting.summary ?? '—'}</Text>
      </View>
      <View style={styles.section}>
        <Text style={styles.label}>Transcript</Text>
        <Text style={styles.body}>{meeting.transcript ?? '—'}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f1a' },
  content: { padding: 16, paddingBottom: 32 },
  centered: { flex: 1, backgroundColor: '#0f0f1a', justifyContent: 'center', alignItems: 'center' },
  section: { marginBottom: 24 },
  label: { color: '#94a3b8', fontSize: 14, marginBottom: 8 },
  body: { color: '#f1f5f9', fontSize: 16, lineHeight: 24 },
  error: { color: '#f87171' },
  pending: { color: '#94a3b8', fontSize: 14, marginBottom: 16 },
});
