import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { CameraView, Camera } from 'expo-camera';
import * as Crypto from 'expo-crypto';
import { useNavigation } from '@react-navigation/native';
import { db } from '../../core/database';

export default function QRScanner() {
  const navigation = useNavigation();
  const [hasPermission, setHasPermission] = useState(null);
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    Camera.requestCameraPermissionsAsync()
      .then(({ status }) => {
        if (active) setHasPermission(status === 'granted');
      })
      .catch(() => {
        if (active) setHasPermission(false);
      });
    return () => { active = false; };
  }, []);

  const handleBarcodeScanned = async ({ data }) => {
    if (scanned || typeof data !== 'string' || !data) return;
    setScanned(true);
    setLoading(true);

    try {
      // Persist only a stable hash, never the raw QR payload.
      const qrHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, data);
      let farmer = await db.query('farmers').findOne({ qr_code_hash: qrHash, deleted_at: null });
      // Upgrade legacy records that stored the raw QR value in earlier builds.
      if (!farmer) {
        const legacyFarmer = await db.query('farmers').findOne({ qr_code_hash: data, deleted_at: null });
        if (legacyFarmer) {
          await db.query('farmers').update({ farmer_id: legacyFarmer.farmer_id }, { qr_code_hash: qrHash, sync_status: 'PENDING' });
          farmer = { ...legacyFarmer, qr_code_hash: qrHash };
        }
      }

      if (farmer) {
        Alert.alert(
          'Farmer Found',
          [farmer.first_name, farmer.last_name].filter(Boolean).join(' '),
          [
            {
              text: 'View Farmer',
              onPress: () => navigation.navigate('FarmerForm', { farmerId: farmer.farmer_id }),
            },
            { text: 'Go Back', onPress: () => navigation.goBack() },
          ]
        );
      } else {
        Alert.alert(
          'New Farmer',
          'QR code not registered. You can attach this reference to a new farmer record.',
          [
            {
              text: 'Create Farmer',
              onPress: () => navigation.navigate('FarmerForm', { qrCodeHash: qrHash }),
            },
            { text: 'Rescan', onPress: () => setScanned(false) },
          ]
        );
      }
    } catch (err) {
      console.error('QR lookup error:', err);
      Alert.alert('Error', 'Failed to look up farmer.');
      setScanned(false);
    } finally {
      setLoading(false);
    }
  };

  if (hasPermission === null) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2e7d32" />
        <Text style={{ marginTop: 12 }}>Requesting camera permission…</Text>
      </SafeAreaView>
    );
  }
  if (hasPermission === false) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorText}>No access to camera</Text>
        <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <CameraView
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        style={StyleSheet.absoluteFillObject}
      />
      <View pointerEvents="none" style={styles.overlay}>
        <View style={styles.frame} />
        <Text style={styles.hint}>Align QR code within the frame</Text>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>Cancel</Text>
        </TouchableOpacity>
        {scanned && (
          <TouchableOpacity style={[styles.button, styles.rescanButton]} onPress={() => setScanned(false)}>
            <Text style={styles.buttonText}>Rescan</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Looking up farmer…</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  errorText: { fontSize: 18, color: '#d32f2f', marginBottom: 20 },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  frame: { width: 240, height: 240, borderWidth: 2, borderColor: '#2e7d32', backgroundColor: 'transparent', borderRadius: 12 },
  hint: { color: '#fff', fontSize: 16, marginTop: 20, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  controls: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 20, backgroundColor: 'rgba(0,0,0,0.8)', marginTop: 'auto' },
  button: { backgroundColor: '#2e7d32', paddingVertical: 10, paddingHorizontal: 30, borderRadius: 8 },
  rescanButton: { backgroundColor: '#f57c00' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  loadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#fff', marginTop: 12, fontSize: 16 },
});
