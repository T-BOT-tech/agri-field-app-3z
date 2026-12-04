import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import { db } from '../../core/database';
import { getApiBaseUrl } from '../../core/api-config';
import { getProjectId } from '../../core/session';

export default function SettingsScreen({ onLogout, onSwitchProject, demoMode = false }) {
  const [pendingCount, setPendingCount] = useState(0);
  const [projectId, setProjectId] = useState(null);
  const [apiOrigin, setApiOrigin] = useState('Not configured');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [pending, activeProject] = await Promise.all([db.query('sync_queue').find({ status: 'PENDING' }), getProjectId()]);
        if (mounted) {
          setPendingCount(pending.length);
          setProjectId(activeProject);
          if (!demoMode) { try { setApiOrigin(getApiBaseUrl()); } catch { setApiOrigin('Not configured'); } }
          else setApiOrigin('Disabled — local demo only');
        }
      } catch (error) { console.warn('[Settings] Unable to load local status:', error); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [demoMode]);
  function confirmLogout() {
    Alert.alert(demoMode ? 'Exit demo?' : 'Sign out?', demoMode ? 'Your sample records remain in the local demo database on this device.' : 'Pending local records remain isolated on this device and can be resumed when the same account and project sign in again.', [
      { text: 'Cancel', style: 'cancel' }, { text: demoMode ? 'Exit' : 'Sign out', style: 'destructive', onPress: () => { void onLogout?.(); } },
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
      {demoMode && <Text style={{ color: '#805b12', backgroundColor: '#fff1cc', padding: 12, borderRadius: 9, marginBottom: 18, fontWeight: '700' }}>DEMO MODE · NO ACCOUNT · NO SERVER SYNC</Text>}
      <Text style={{ color: '#526157', marginBottom: 6 }}>API server</Text><Text selectable style={{ color: '#17251b', marginBottom: 18 }}>{apiOrigin}</Text>
      <Text style={{ color: '#526157', marginBottom: 6 }}>Active project</Text><Text selectable style={{ color: '#17251b', marginBottom: 18 }}>{demoMode ? 'Agri Field Demonstration (local)' : projectId || 'None'}</Text>
      <Text style={{ color: '#526157', marginBottom: 6 }}>{demoMode ? 'Local queued items (not synced)' : 'Pending sync items'}</Text>{loading ? <ActivityIndicator /> : <Text style={{ color: '#17251b', marginBottom: 24 }}>{pendingCount}</Text>}
      {!!onSwitchProject && <TouchableOpacity onPress={confirmSwitchProject} style={{ padding: 15, backgroundColor: '#247a43', borderRadius: 10, marginBottom: 12 }}><Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Switch project</Text></TouchableOpacity>}
      <TouchableOpacity onPress={confirmLogout} style={{ padding: 15, borderWidth: 1, borderColor: '#a32222', borderRadius: 10 }}><Text style={{ color: '#a32222', textAlign: 'center', fontWeight: '700' }}>{demoMode ? 'Exit demo' : 'Sign out'}</Text></TouchableOpacity>
    </View>
  );
}
