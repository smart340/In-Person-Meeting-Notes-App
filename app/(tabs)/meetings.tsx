import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSupabase } from '@/lib/supabase';
import type { Meeting } from '@/lib/supabase';

export default function MeetingsScreen() {
  const { getMeetings } = useSupabase();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const list = await getMeetings();
        if (mounted) setMeetings(list);
      } catch (e) {
        if (mounted) setError(e instanceof Error ? e.message : 'Failed to load');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [getMeetings]);

  const renderItem = ({ item }: { item: Meeting }) => (
    <TouchableOpacity
      style={styles.item}
      onPress={() => router.push(`/meeting/${item.id}`)}
      activeOpacity={0.7}
    >
      <Text style={styles.itemTitle} numberOfLines={1}>
        {item.summary || 'Meeting'}
      </Text>
      <Text style={styles.itemMeta}>
        {item.status === 'processed' ? 'Transcript ready' : 'Processing…'}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={meetings}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No meetings yet. Record one from the Record tab.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f1a' },
  centered: { flex: 1, backgroundColor: '#0f0f1a', justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingBottom: 32 },
  item: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  itemTitle: { color: '#f1f5f9', fontSize: 16, marginBottom: 4 },
  itemMeta: { color: '#94a3b8', fontSize: 14 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 24 },
  error: { color: '#f87171' },
});
