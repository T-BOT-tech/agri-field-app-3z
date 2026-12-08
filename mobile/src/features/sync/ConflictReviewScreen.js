import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, RefreshControl, SafeAreaView, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { db } from '../../core/database';
import { applyIncomingFarmerConflict, applyIncomingPlotConflict, applyIncomingSurveyConflict, applyIncomingFarmDomainConflict, fetchConflictDetails, fetchOpenConflicts, keepServerConflictVersion } from '../../core/conflict-client';

function prettyPayload(value) {
  if (!value) return 'No payload snapshot was stored.';
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return String(value);
  }
}

async function reconcileAppliedConflictLocally(result) {
  if (!result?.conflict_id || !result?.entity_type || !result?.entity_id) {
    return { queueFound: false, reason: 'server_response_scope_missing' };
  }
  const conflictedItems = await db.query('sync_queue').find({ status: 'CONFLICT' });
  const item = conflictedItems.find(row =>
    row.last_error === `conflict:${result.conflict_id}` &&
    row.entity_type === result.entity_type &&
    String(row.entity_id) === String(result.entity_id)
  );
  if (!item) return { queueFound: false, reason: 'local_conflict_operation_not_found' };
  try {
    const confirmation = await db.confirmSyncOperation({
      queueId: item.queue_id,
      entityType: result.entity_type,
      entityId: result.entity_id,
      version: result.version,
    });
    return { queueFound: true, ...confirmation };
  } catch (error) {
    return { queueFound: true, recoveryError: String(error?.message || error) };
  }
}

async function reconcileKeptServerConflictLocally(conflict, snapshot) {
  if (!conflict?.conflict_id || !conflict?.entity_type || !conflict?.entity_id) return { queueFound: false };
  const rows = await db.query('sync_queue').find({ status: 'CONFLICT' });
  const item = rows.find(row => row.last_error === `conflict:${conflict.conflict_id}` &&
    row.entity_type === conflict.entity_type && String(row.entity_id) === String(conflict.entity_id));
  if (!item) return { queueFound: false };
  try {
    return { queueFound: true, ...(await db.restoreKeptServerConflict({
      queueId: item.queue_id, conflictId: conflict.conflict_id,
      entityType: conflict.entity_type, entityId: conflict.entity_id, snapshot,
    })) };
  } catch (error) {
    return { queueFound: true, recoveryError: String(error?.message || error) };
  }
}

function keptServerConflictMessage(recovery) {
  if (!recovery?.queueFound) return 'The server kept its current record, but this device has no matching local conflict operation. Its local record was not changed; reload it from the server before continuing.';
  if (recovery.recoveryError) return `The server kept its current record, but local recovery failed: ${recovery.recoveryError}. The local record was not confirmed as restored.`;
  if (recovery.laterOperationsPreserved) return 'The server kept its current record. Later local edits were preserved and remain blocked for review; they were not overwritten or sent automatically.';
  if (recovery.entityRestored) return 'The server version was restored on this device. The incoming operation is recorded as rejected, not as server-applied.';
  return 'The server kept its current record. Local recovery did not report a completed restore.';
}

function appliedConflictMessage(recovery) {
  if (!recovery?.queueFound) {
    return 'The server applied the incoming record, but this device has no matching local conflict operation. Its local copy was not changed; reload the record from the server before continuing.';
  }
  if (recovery.recoveryError) {
    return `The server applied the incoming record, but local queue recovery failed: ${recovery.recoveryError}. The local conflict remains visible for recovery.`;
  }
  if (!recovery.entityReconciled) {
    return 'The conflict operation is server-confirmed. A later local edit was preserved and remains pending sync.';
  }
  return 'The incoming record was applied. This device’s matching queue item and local record now reflect the server-confirmed version.';
}

function ConflictRow({ item, selected, onPress }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`View conflict for ${item.entity_type} ${item.entity_id}`}
      onPress={onPress}
      style={[styles.conflictCard, selected && styles.selectedCard]}
    >
      <View style={styles.rowTop}>
        <Text style={styles.entity}>{item.entity_type} · {item.entity_id}</Text>
        <Text style={styles.openBadge}>OPEN</Text>
      </View>
      <Text style={styles.versionText}>
        Server v{item.current_version ?? '—'} · Incoming v{item.incoming_version ?? '—'}
      </Text>
      <Text style={styles.dateText}>{item.created_at || 'Date unavailable'}</Text>
    </TouchableOpacity>
  );
}

export default function ConflictReviewScreen() {
  const [conflicts, setConflicts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [resolving, setResolving] = useState(false);

  const load = useCallback(async () => {
    try {
      setError('');
      const rows = await fetchOpenConflicts();
      setConflicts(rows);
      if (selected && !rows.some(row => row.conflict_id === selected)) {
        setSelected(null);
        setDetails(null);
      }
    } catch (err) {
      setError(String(err?.message || err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selected]);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => { if (active) await load(); })();
    return () => { active = false; };
  }, [load]));

  const openDetails = async (conflictId) => {
    setSelected(conflictId);
    setDetails(null);
    setError('');
    try {
      setDetails(await fetchConflictDetails(conflictId));
    } catch (err) {
      setError(String(err?.message || err));
    }
  };

  const selectedRow = conflicts.find(row => row.conflict_id === selected);
  const applyIncomingFarmer = () => {
    if (!selectedRow || selectedRow.entity_type !== 'FARMER' || resolving || !details) return;
    Alert.alert(
      'Apply incoming farmer changes?',
      'This will apply the stored incoming farmer profile fields only if the server record is still at the version shown. Server-managed identity, tenant, credit and lifecycle fields will remain unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Apply incoming', onPress: async () => {
          setResolving(true);
          setError('');
          try {
            const result = await applyIncomingFarmerConflict(selectedRow.conflict_id);
            const localRecovery = await reconcileAppliedConflictLocally(result);
            setSelected(null);
            setDetails(null);
            await load();
            Alert.alert('Conflict resolved', appliedConflictMessage(localRecovery));
          } catch (err) {
            setError(String(err?.message || err));
          } finally {
            setResolving(false);
          }
        } },
      ],
    );
  };

  const applyIncomingPlot = () => {
    if (!selectedRow || selectedRow.entity_type !== 'PLOT' || resolving || !details) return;
    Alert.alert(
      'Apply incoming plot changes?',
      'This applies the stored plot snapshot only if the server plot version is unchanged and any farmer reference is still active in this project. The server validates geometry and recalculates polygon area. The incoming EUDR risk value is never trusted.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Apply incoming', onPress: async () => {
          setResolving(true);
          setError('');
          try {
            const result = await applyIncomingPlotConflict(selectedRow.conflict_id);
            const localRecovery = await reconcileAppliedConflictLocally(result);
            setSelected(null);
            setDetails(null);
            await load();
            Alert.alert('Conflict resolved', appliedConflictMessage(localRecovery));
          } catch (err) {
            setError(String(err?.message || err));
          } finally {
            setResolving(false);
          }
        } },
      ],
    );
  };

  const applyIncomingSurvey = () => {
    if (!selectedRow || selectedRow.entity_type !== 'SURVEY' || resolving || !details) return;
    Alert.alert(
      'Apply incoming survey?',
      'This requires an intact v2 survey digest, the exact published schema, an active same-project farmer and original field agent, and an unchanged survey version. Any attached photo manifest must reference uploaded, tenant-scoped evidence whose stored R2 bytes pass hash and provenance verification. Evidence records and objects are never overwritten.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Apply incoming', onPress: async () => {
          setResolving(true);
          setError('');
          try {
            const result = await applyIncomingSurveyConflict(selectedRow.conflict_id);
            const localRecovery = await reconcileAppliedConflictLocally(result);
            setSelected(null);
            setDetails(null);
            await load();
            Alert.alert('Conflict resolved', appliedConflictMessage(localRecovery));
          } catch (err) {
            setError(String(err?.message || err));
          } finally {
            setResolving(false);
          }
        } },
      ],
    );
  };

  const applyIncomingFarmDomain = () => {
    if (!selectedRow || !['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(selectedRow.entity_type) || resolving || !details) return;
    Alert.alert(
      'Apply incoming farm operations changes?',
      'The server will revalidate the stored snapshot, its project-scoped farmer/farm/plot/crop-cycle references, and relevant dates and quantities. The current record must still match the conflict version. Relationship data is reported association information, not proof of land title or legal ownership.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Apply incoming', onPress: async () => {
          setResolving(true);
          setError('');
          try {
            const result = await applyIncomingFarmDomainConflict(selectedRow.conflict_id);
            const localRecovery = await reconcileAppliedConflictLocally(result);
            setSelected(null);
            setDetails(null);
            await load();
            Alert.alert('Conflict resolved', appliedConflictMessage(localRecovery));
          } catch (err) {
            setError(String(err?.message || err));
          } finally {
            setResolving(false);
          }
        } },
      ],
    );
  };

  const keepServerVersion = () => {
    if (!selectedRow || resolving) return;
    Alert.alert(
      'Keep current server record?',
      'The incoming device change will be rejected permanently. The current server record will remain unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Keep server version', style: 'destructive', onPress: async () => {
          setResolving(true);
          setError('');
          try {
            const resolution = await keepServerConflictVersion(selectedRow.conflict_id);
            const localRecovery = await reconcileKeptServerConflictLocally(selectedRow, resolution?.current_payload_json);
            setSelected(null);
            setDetails(null);
            await load();
            Alert.alert('Conflict resolved', keptServerConflictMessage(localRecovery));
          } catch (err) {
            setError(String(err?.message || err));
          } finally {
            setResolving(false);
          }
        } },
      ],
    );
  };


  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Sync conflicts</Text>
        <Text style={styles.subtitle}>Review preserved server and incoming snapshots before deciding how to reconcile them.</Text>
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#2e7d32" /></View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        >
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {conflicts.length === 0 ? (
            <View style={styles.empty}><Text style={styles.emptyTitle}>No open conflicts</Text><Text style={styles.muted}>New conflicts will appear here when the device syncs.</Text></View>
          ) : (
            <View>
              {conflicts.map(item => (
                <ConflictRow
                  key={item.conflict_id}
                  item={item}
                  selected={selected === item.conflict_id}
                  onPress={() => openDetails(item.conflict_id)}
                />
              ))}
            </View>
          )}
          {selectedRow && (
            <View style={styles.detailCard}>
              <Text style={styles.sectionTitle}>Conflict details</Text>
              <Text style={styles.muted}>Conflict ID: {selectedRow.conflict_id}</Text>
              <Text style={styles.versionText}>Server version {selectedRow.current_version ?? '—'} · Incoming version {selectedRow.incoming_version ?? '—'}</Text>
              {details ? (
                <>
                  <Text style={styles.payloadTitle}>Current server record</Text>
                  <Text selectable style={styles.payload}>{prettyPayload(details.current_payload_json)}</Text>
                  <Text style={styles.payloadTitle}>Incoming device record</Text>
                  <Text selectable style={styles.payload}>{prettyPayload(details.incoming_payload_json)}</Text>
                </>
              ) : <ActivityIndicator color="#2e7d32" />}
              {selectedRow.entity_type === 'FARMER' && (
                <TouchableOpacity accessibilityRole="button" disabled={resolving || !details} onPress={applyIncomingFarmer} style={styles.applyButton}>
                  {resolving ? <ActivityIndicator color="#fff" /> : <Text style={styles.resolveButtonText}>Apply incoming farmer version</Text>}
                </TouchableOpacity>
              )}
              {selectedRow.entity_type === 'PLOT' && (
                <TouchableOpacity accessibilityRole="button" disabled={resolving || !details} onPress={applyIncomingPlot} style={styles.applyButton}>
                  {resolving ? <ActivityIndicator color="#fff" /> : <Text style={styles.resolveButtonText}>Apply incoming plot version</Text>}
                </TouchableOpacity>
              )}
              {selectedRow.entity_type === 'SURVEY' && (
                <TouchableOpacity accessibilityRole="button" disabled={resolving || !details} onPress={applyIncomingSurvey} style={styles.applyButton}>
                  {resolving ? <ActivityIndicator color="#fff" /> : <Text style={styles.resolveButtonText}>Apply incoming survey version</Text>}
                </TouchableOpacity>
              )}
              {['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(selectedRow.entity_type) && (
                <TouchableOpacity accessibilityRole="button" disabled={resolving || !details} onPress={applyIncomingFarmDomain} style={styles.applyButton}>
                  {resolving ? <ActivityIndicator color="#fff" /> : <Text style={styles.resolveButtonText}>Apply incoming {selectedRow.entity_type.replace(/_/g, ' ').toLowerCase()} version</Text>}
                </TouchableOpacity>
              )}
              <TouchableOpacity accessibilityRole="button" disabled={resolving || !details} onPress={keepServerVersion} style={styles.resolveButton}>
                {resolving ? <ActivityIndicator color="#fff" /> : <Text style={styles.resolveButtonText}>Keep server version</Text>}
              </TouchableOpacity>
              <View style={styles.notice}>
                <Text style={styles.noticeTitle}>Version-checked actions</Text>
                <Text style={styles.noticeText}>{selectedRow.entity_type === 'FARMER' ? 'Applying incoming uses the server-stored snapshot and succeeds only if the current farmer version has not changed. Only approved profile fields are applied.' : selectedRow.entity_type === 'PLOT' ? 'Applying incoming uses the server-stored snapshot and requires an unchanged plot version and active same-project farmer reference. Geometry is validated and polygon area is recalculated on the server; EUDR risk is not accepted from the device.' : selectedRow.entity_type === 'SURVEY' ? 'Applying incoming requires a v2 digest, exact published schema, valid answers, active farmer and original agent, matching plot relationship, and unchanged version. Any photo manifest is checked against tenant-scoped uploaded evidence and actual R2 bytes; separate evidence records are preserved.' : ['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(selectedRow.entity_type) ? 'Applying incoming revalidates all relevant fields and project-scoped references, requires an unchanged server version, and writes the entity update, original sync-event transition, conflict resolution and audit event together. Farmer–farm relationship types such as OWNER_REPORTED are reported associations, not verified land title.' : 'Incoming application is not supported for this entity type. Keep the server record or leave the conflict open until its entity-specific reconciliation rules are implemented.'}</Text>
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f6f5' },
  header: { backgroundColor: '#fff', padding: 20, borderBottomWidth: 1, borderBottomColor: '#e5e8e5' },
  title: { fontSize: 25, fontWeight: '700', color: '#1e3a2f' },
  subtitle: { marginTop: 5, color: '#66736a', fontSize: 13, lineHeight: 19 },
  content: { padding: 16, paddingBottom: 36 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  conflictCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e8e5', borderRadius: 12, padding: 14, marginBottom: 10 },
  selectedCard: { borderColor: '#2e7d32', borderWidth: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  entity: { color: '#20382c', fontSize: 14, fontWeight: '700', flex: 1 },
  openBadge: { color: '#9a5b00', backgroundColor: '#fff2d8', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 11, fontWeight: '700' },
  versionText: { color: '#46554b', marginTop: 8, fontSize: 13, fontWeight: '600' },
  dateText: { color: '#89928b', marginTop: 4, fontSize: 12 },
  empty: { backgroundColor: '#fff', borderRadius: 12, padding: 24, alignItems: 'center' },
  emptyTitle: { color: '#20382c', fontWeight: '700', fontSize: 17 },
  muted: { color: '#748078', fontSize: 12, marginTop: 5 },
  detailCard: { marginTop: 8, backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e5e8e5' },
  sectionTitle: { color: '#20382c', fontWeight: '700', fontSize: 18, marginBottom: 6 },
  payloadTitle: { color: '#20382c', fontWeight: '700', marginTop: 16, marginBottom: 7 },
  payload: { backgroundColor: '#f2f4f2', color: '#34443a', borderRadius: 8, padding: 10, fontSize: 11, lineHeight: 16 },
  applyButton: { marginTop: 16, padding: 14, borderRadius: 9, backgroundColor: '#236a3b', alignItems: 'center' },
  resolveButton: { marginTop: 10, padding: 14, borderRadius: 9, backgroundColor: '#8b2f24', alignItems: 'center' },
  resolveButtonText: { color: '#fff', fontWeight: '700' },
  notice: { marginTop: 16, padding: 12, backgroundColor: '#fff7e8', borderRadius: 8, borderWidth: 1, borderColor: '#f1dfba' },
  noticeTitle: { color: '#805000', fontWeight: '700', marginBottom: 4 },
  noticeText: { color: '#705a35', fontSize: 12, lineHeight: 18 },
  error: { color: '#b42318', backgroundColor: '#fff0ef', padding: 10, borderRadius: 8, marginBottom: 12 },
});
