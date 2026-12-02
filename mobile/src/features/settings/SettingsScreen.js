import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import { db } from '../../core/database';
import { getApiBaseUrl } from '../../core/api-config';
import { getProjectId } from '../../core/session';

export default function SettingsScreen({ onLogout, onSwitchProject }) {
  const [pendingCount, setPendingCount] = useState(0);
  const [projectId, setProjectId] = useState(null);
  const [apiOrigin, setApiOrigin] = useState('Not configured');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [pending, activeProject] = await Promise.all([db.query('sync_queue').find({ status: 'PENDING' }), getProjectId()]);
        if (mounted) { setPendingCount(pending.length); setProjectId(activeProject); try { setApiOrigin(getApiBaseUrl()); } catch { setApiOrigin('Not configured'); } }
      } catch (error) { console.warn('[Settings] Unable to load local status:', error); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, []);
  function confirmLogout() {
    Alert.alert('Sign out?', 'Pending local records remain isolated on this device and can be resumed when the same account and project sign in again.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { void onLogout?.(); } },
    ]);
  }
  function confirmSwitchProject() {
    Alert.alert('Switch project?', 'The current project database will be closed. Its pending work remains saved for when you return to this project.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Continue', onPress: () => { void onSwitchProject?.(); } },
    ]);
  }
  return (
    <View style={{ padding: 20, flex: 1, backgroundColor: '#f4f7f2' }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: '#17251b', marginBottom: 20 }}>Settings</Text>
      <Text style={{ color: '#526157', marginBottom: 6 }}>API server</Text><Text selectable style={{ color: '#17251b', marginBottom: 18 }}>{apiOrigin}</Text>
      <Text style={{ color: '#526157', marginBottom: 6 }}>Active project</Text><Text selectable style={{ color: '#17251b', marginBottom: 18 }}>{projectId || 'None'}</Text>
      <Text style={{ color: '#526157', marginBottom: 6 }}>Pending sync items</Text>{loading ? <ActivityIndicator /> : <Text style={{ color: '#17251b', marginBottom: 24 }}>{pendingCount}</Text>}
      <TouchableOpacity onPress={confirmSwitchProject} style={{ padding: 15, backgroundColor: '#247a43', borderRadius: 10, marginBottom: 12 }}><Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Switch project</Text></TouchableOpacity>
      <TouchableOpacity onPress={confirmLogout} style={{ padding: 15, borderWidth: 1, borderColor: '#a32222', borderRadius: 10 }}><Text style={{ color: '#a32222', textAlign: 'center', fontWeight: '700' }}>Sign out</Text></TouchableOpacity>
    </View>
  );
}
