// src/features/farmers/FarmerList.js
//
// Farmer roster screen: searchable list with sync-status badges and
// navigation to FarmerForm / QRScanner. Data is wired to Dync via `db`.

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { db } from '../../core/database';

const SYNC_META = {
  SYNCED: { label: 'Synced', color: '#2e7d32', bg: '#e6f4ea' },
  PENDING: { label: 'Pending', color: '#a06400', bg: '#fdf3d7' },
  FAILED: { label: 'Failed', color: '#c62828', bg: '#fdecea' },
};

function initials(first = '', last = '') {
  const safeFirst = String(first ?? '').trim();
  const safeLast = String(last ?? '').trim();
  return `${(safeFirst[0] || '').toUpperCase()}${(safeLast[0] || '').toUpperCase()}` || '?';
}

function SyncBadge({ status }) {
  const meta = SYNC_META[status] || SYNC_META.PENDING;
  return (
    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: meta.color }]} />
      <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
}

function FarmerRow({ item, onPress }) {
  const farmer = item && typeof item === 'object' ? item : {};
  const farmerId = String(farmer.farmer_id ?? 'unknown');
  return (
    <TouchableOpacity testID={`farmer-row-${farmerId}`} style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials(farmer.first_name, farmer.last_name)}</Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>
          {String(farmer.first_name ?? '')} {String(farmer.last_name ?? '')}
        </Text>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {farmer.village_name || 'No village'}
          {farmer.phone_number ? ` · ${farmer.phone_number}` : ''}
        </Text>
      </View>
      <SyncBadge status={farmer.sync_status} />
    </TouchableOpacity>
  );
}

export default function FarmerList({ navigation, demoMode = false }) {
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const result = await db.query('farmers').find({ deleted_at: null });
      setFarmers(Array.isArray(result) ? result.filter((row) => row && typeof row === 'object' && row.farmer_id != null) : []);
    } catch (err) {
      console.error('[v0] Failed to load farmers:', err);
      setFarmers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh whenever the screen regains focus (e.g. after creating a farmer).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        if (active) await load();
      })();
      return () => {
        active = false;
      };
    }, [load])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return farmers;
    return farmers.filter((f) => {
      const haystack = `${f.first_name || ''} ${f.last_name || ''} ${f.village_name || ''} ${f.phone_number || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [farmers, query]);

  const pendingCount = useMemo(
    () => farmers.filter((f) => f.sync_status !== 'SYNCED').length,
    [farmers]
  );

  return (
    <SafeAreaView testID="screen-farmers" style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.title}>Farmers</Text>
            <Text style={styles.subtitle}>
              {farmers.length} registered
              {pendingCount > 0 ? ` · ${pendingCount} awaiting sync` : ' · all synced'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.conflictButton}
              onPress={() => navigation.navigate('SyncConflicts')}
              accessibilityLabel="Review open sync conflicts"
            >
              <Text style={styles.conflictButtonText}>Sync issues</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={() => navigation.navigate('Settings')}
              accessibilityLabel="Open app settings"
            >
              <Text style={styles.settingsButtonText}>Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.scanButton}
              onPress={() => navigation.navigate('QRScanner')}
              accessibilityLabel="Scan QR code to find a farmer"
            >
              <Text style={styles.scanButtonText}>Scan QR</Text>
            </TouchableOpacity>
          </View>
        </View>

        {demoMode && <View style={styles.demoBanner}><Text style={styles.demoBannerText}>DEMO MODE · SAMPLE DATA ONLY · OFFLINE</Text></View>}
        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, village, or phone"
          placeholderTextColor="#9aa19c"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2e7d32" />
          <Text style={styles.centerText}>Loading farmers…</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, index) => String(item?.farmer_id ?? `farmer-row-${index}`)}
          renderItem={({ item }) => (
            <FarmerRow
              item={item}
              onPress={() => navigation.navigate('FarmerProfile', { farmerId: item?.farmer_id })}
            />
          )}
          contentContainerStyle={
            filtered.length === 0 ? styles.emptyContent : styles.listContent
          }
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2e7d32']} tintColor="#2e7d32" />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>
                {query ? 'No matching farmers' : 'No farmers yet'}
              </Text>
              <Text style={styles.emptyText}>
                {query
                  ? 'Try a different name or village.'
                  : 'Add your first farmer to get started.'}
              </Text>
            </View>
          }
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('FarmerForm')}
        testID="farmers-add-button"
        accessibilityLabel="Add a new farmer"
        activeOpacity={0.85}
      >
        <Text style={styles.fabIcon}>+</Text>
        <Text style={styles.fabText}>New Farmer</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  conflictButton: { backgroundColor: '#fff2d8', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 20 },
  conflictButtonText: { color: '#805000', fontWeight: '600', fontSize: 13 },
  settingsButton: { backgroundColor: '#edf0ed', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 20 },
  settingsButtonText: { color: '#34483a', fontWeight: '600', fontSize: 13 },
  title: { fontSize: 26, fontWeight: '700', color: '#1e3a2f' },
  subtitle: { fontSize: 13, color: '#666', marginTop: 2 },
  scanButton: {
    backgroundColor: '#e6f4ea',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  scanButtonText: { color: '#2e7d32', fontWeight: '600', fontSize: 14 },
  demoBanner: { backgroundColor: '#fff4d6', borderRadius: 8, paddingVertical: 9, paddingHorizontal: 12, marginTop: 12 },
  demoBannerText: { color: '#805b12', fontSize: 11, fontWeight: '800', letterSpacing: 0.5, textAlign: 'center' },
  search: {
    marginTop: 14,
    backgroundColor: '#f0f2f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: '#1e3a2f',
  },
  listContent: { padding: 16, paddingBottom: 120 },
  emptyContent: { flexGrow: 1, justifyContent: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#eee',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e6f4ea',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#2e7d32', fontWeight: '700', fontSize: 16 },
  cardBody: { flex: 1, marginRight: 10 },
  cardName: { fontSize: 16, fontWeight: '600', color: '#1e3a2f' },
  cardMeta: { fontSize: 13, color: '#666', marginTop: 2 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  badgeDot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  centerText: { marginTop: 12, color: '#666', fontSize: 15 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1e3a2f', marginBottom: 6 },
  emptyText: { fontSize: 14, color: '#666', textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2e7d32',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  fabIcon: { color: '#fff', fontSize: 20, fontWeight: '700', marginRight: 8, marginTop: -2 },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
