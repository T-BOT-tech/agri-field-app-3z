import React, { useState } from 'react';
import { ActivityIndicator, Alert, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { enqueueEvidence } from '../../core/field-workflow';
import { db } from '../../core/database';

export default function EvidenceCaptureScreen({ navigation, route }) {
  const { entityType = 'FARMER', entityId, evidenceType = 'PHOTO' } = route.params || {};
  const [busy, setBusy] = useState(false);

  const capture = async () => {
    if (!entityId) {
      Alert.alert('Evidence', 'A farmer, plot, or survey must be selected first.');
      return;
    }
    setBusy(true);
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
      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const queued = await enqueueEvidenceFromUri(db, {
        entityType,
        entityId,
        evidenceType,
        localUri: asset.uri,
        contentType: asset.mimeType || 'image/jpeg',
        fileName: asset.fileName || `evidence-${Date.now()}.jpg`,
      });
      Alert.alert('Saved offline', `Evidence ${queued.evidence_id} is queued and will upload when authenticated and connected.`);
      navigation.goBack();
    } catch (error) {
      console.error('[EvidenceCapture] capture failed:', error);
      Alert.alert('Evidence error', String(error?.message || error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Capture Evidence</Text>
        <Text style={styles.context}>{entityType} · {entityId}</Text>
        <Text style={styles.help}>The photo is saved locally first. No network connection is required to complete field capture.</Text>
        <TouchableOpacity disabled={busy} style={styles.button} onPress={capture}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Take Photo</Text>}
        </TouchableOpacity>
        <TouchableOpacity disabled={busy} style={styles.cancel} onPress={() => navigation.goBack()}>
          <Text>Cancel</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

async function enqueueEvidenceFromUri(dbInstance, input) {
  const FileSystem = await import('expo-file-system');
  const { EncodingType } = FileSystem;
  const info = await FileSystem.getInfoAsync(input.localUri, { size: true });
  if (!info.exists || !Number.isSafeInteger(info.size) || info.size < 1) throw new Error('captured_file_unavailable');
  const base64 = await FileSystem.readAsStringAsync(input.localUri, { encoding: EncodingType.Base64 });
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  if (bytes.byteLength !== info.size) throw new Error('captured_file_size_mismatch');
  if (!globalThis.crypto?.subtle) throw new Error('crypto_subtle_unavailable');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const contentHash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return enqueueEvidence(dbInstance, { ...input, contentHash, contentLength: info.size });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 10 },
  context: { fontSize: 15, color: '#555', marginBottom: 18 },
  help: { fontSize: 16, lineHeight: 24, marginBottom: 28 },
  button: { backgroundColor: '#2e7d32', padding: 16, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 17 },
  cancel: { alignItems: 'center', padding: 16 },
});
