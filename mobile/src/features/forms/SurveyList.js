import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { db } from '../../core/database';

export default function SurveyList({ demoMode = false }) {
  const navigation = useNavigation();
  const [surveys, setSurveys] = useState([]);

  const [loading, setLoading] = useState(true);
  const loadSurveys = useCallback(async () => {
    try {
      const rows = await db.query('surveys').find();
      setSurveys(rows.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))));
    } catch (error) {
      console.warn('[SurveyList] Unable to load local surveys:', error);
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void loadSurveys(); }, [loadSurveys]));

  return (
    <View style={styles.container}>
      <View style={styles.intro}>
        <Text style={styles.title}>Field surveys</Text>
        <Text style={styles.subtitle}>Saved assessments on this device. Start a survey from a farmer profile to keep the record linked correctly.</Text>
        {demoMode && <Text style={styles.demoBanner}>DEMO MODE · LOCAL SAMPLE SURVEYS · NO SYNC</Text>}
        <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('FarmerList')}>
          <Text style={styles.buttonText}>Choose farmer to start survey</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={surveys}
        refreshing={loading}
        onRefresh={() => { setLoading(true); void loadSurveys(); }}
        keyExtractor={(s) => s.survey_id}
        contentContainerStyle={surveys.length ? styles.list : styles.empty}
        ListEmptyComponent={<Text style={styles.muted}>No surveys saved yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.survey_id}</Text>
            <Text style={styles.meta}>Farmer: {item.farmer_id}</Text>
            {item.plot_id ? <Text style={styles.meta}>Plot: {item.plot_id}</Text> : null}
            <Text style={styles.meta}>Recorded: {item.created_at ? new Date(item.created_at).toLocaleString() : 'Date unavailable'}</Text>
            <Text style={styles.meta}>Estimated yield: {item.estimated_yield_kg ?? '—'} kg · {item.sync_status || 'LOCAL'}</Text>
          </View>
        )}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7f2' },
  intro: { padding: 18, backgroundColor: '#fff' },
  title: { fontSize: 23, fontWeight: '800', color: '#1e3a2f' },
  subtitle: { color: '#647168', fontSize: 13, lineHeight: 19, marginTop: 5 },
  button: { backgroundColor: '#247a43', borderRadius: 9, padding: 13, marginTop: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
  list: { padding: 16 },
  empty: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  muted: { color: '#748078' },
  demoBanner: { color: '#805b12', backgroundColor: '#fff1cc', padding: 9, borderRadius: 8, marginTop: 10, fontSize: 11, fontWeight: '800' },
  card: { backgroundColor: '#fff', borderRadius: 11, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e5e9e5' },
  name: { color: '#20382c', fontWeight: '700' },
  meta: { color: '#68756c', fontSize: 12, marginTop: 5 },
});