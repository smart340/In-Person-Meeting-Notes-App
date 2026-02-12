import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#6366f1',
        tabBarInactiveTintColor: '#94a3b8',
        headerStyle: { backgroundColor: '#1a1a2e' },
        headerTintColor: '#f1f5f9',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Record', tabBarLabel: 'Record' }} />
      <Tabs.Screen name="meetings" options={{ title: 'Meetings', tabBarLabel: 'Meetings' }} />
    </Tabs>
  );
}
