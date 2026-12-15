import React, { useState } from 'react';
import { Alert, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { db } from '../../core/database';
import { enqueueEvidence } from '../../core/field-workflow';
import { sha256Bytes } from '@agri-field/shared';
import { persistEvidenceFile } from '../../core/evidence-file-storage';

export default function EvidenceCaptureScreen({ demoMode = false }) {
  const navigation = useNavigation();
  const route = useRoute();
  const { entityType, entityId, evidenceType = 'PHOTO' } = route.params || {};
  const [saving, setSaving] = useState(false);

  const capture = async () => {
    if (!entityType || !entityId) {
      Alert.alert('Evidence', 'A valid farmer, plot, or survey is required.');
      return;
    }

    setSaving(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera permission', 'Camera access is required to capture evidence.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        exif: false,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;

      const uri = result.assets[0].uri;
      const FileSystem = await import('expo-file-system/legacy');
      const info = await FileSystem.getInfoAsync(uri, { size: true });
      if (!info.exists || !Number.isSafeInteger(info.size) || info.size < 1) throw new Error('evidence_file_invalid');
      const encoded = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      const binary = globalThis.atob(encoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      if (bytes.byteLength !== info.size) throw new Error('evidence_size_mismatch');

      const contentHash = await sha256Bytes(bytes);
      const durableUri = await persistEvidenceFile({ sourceUri: uri, contentHash, contentLength: bytes.byteLength });
      await enqueueEvidence(db, {
        entityType,
        entityId,
        evidenceType,
        localUri: durableUri,
        contentHash,
        contentLength: bytes.byteLength,
        contentType: result.assets[0].mimeType || 'image/jpeg',
        capturedAt: new Date().toISOString(),
        metadata: { source: 'mobile_camera' },
        fileName: result.assets[0].fileName || `evidence-${contentHash.slice(0, 12)}.jpg`,
      });

      Alert.alert(demoMode ? 'Saved in demo' : 'Saved offline', demoMode ? 'This evidence remains on this device in the local demo and will never upload.' : 'Evidence is safely queued and will upload after authentication and connectivity are available.');
      navigation.goBack();
    } catch (error) {
      console.error('Evidence capture error:', error);
      Alert.alert('Evidence capture failed', String(error?.message || error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Capture Evidence</Text>
        <Text style={styles.subtitle}>{entityType || 'ENTITY'} · {entityId || 'Missing record'}</Text>
        {demoMode && <Text style={{ color: '#805b12', backgroundColor: '#fff1cc', padding: 10, borderRadius: 8, marginBottom: 16, fontWeight: '700' }}>DEMO MODE · LOCAL ONLY · NO UPLOAD</Text>}
        <Text style={styles.help}>{demoMode ? 'Photos stay on this device in the demo. They are not uploaded or synchronized.' : 'Photos are stored locally first. Upload happens through the authenticated evidence queue.'}</Text>
        <TouchableOpacity style={styles.captureButton} onPress={capture} disabled={saving}>
          <Text style={styles.captureText}>{saving ? 'Saving…' : '📸 Take Photo'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelButton} onPress={() => navigation.goBack()} disabled={saving}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '700', color: '#1e3a2f', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#555', marginBottom: 16 },
  help: { fontSize: 16, lineHeight: 24, color: '#444', marginBottom: 28 },
  captureButton: { backgroundColor: '#2e7d32', paddingVertical: 15, borderRadius: 10, alignItems: 'center' },
  captureText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  cancelButton: { paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  cancelText: { color: '#666', fontSize: 16 },
});
