// src/features/mapping/MapView.js
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import MapView, { Marker, Polygon, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import { validatePolygon, calculateArea, checkEUDRArea } from './PolygonDrawer';
import { db } from '../../core/database';

// ─── MapView Component ──────────────────────────────────────────────

export default function MapViewScreen({ route }) {
  const navigation = useNavigation();
  const { farmerId, plotId } = route.params || {};

  const mapRef = useRef(null);
  const [coordinates, setCoordinates] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [region, setRegion] = useState({ latitude: 9.03, longitude: 38.74, latitudeDelta: 0.08, longitudeDelta: 0.08 });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (plotId) {
          const plot = await db.query('plots').findOne({ plot_id: plotId });
          if (plot?.geojson_data) {
            const geometry = typeof plot.geojson_data === 'string' ? JSON.parse(plot.geojson_data) : plot.geojson_data;
            const ring = geometry?.coordinates?.[0] || [];
            const closed = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
            if (active) setCoordinates((closed ? ring.slice(0, -1) : ring).map(([longitude, latitude]) => ({ latitude, longitude })));
          }
        }
        setLoadingLocation(false);
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') {
            if (active) setLocationError('Location permission is off. You can still move the map and add boundary points manually.');
            return;
          }
          const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 10000 });
          if (!active) return;
          const { latitude, longitude } = location.coords;
          const nextRegion = { latitude, longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 };
          setCurrentLocation({ latitude, longitude });
          setRegion(nextRegion);
          mapRef.current?.animateToRegion(nextRegion, 500);
        } catch (locationError) {
          if (active) setLocationError('GPS is unavailable right now. Move the map to the field and add boundary points manually.');
        }
      } catch (error) {
        if (active) {
          setLoadingLocation(false);
          setLocationError(String(error?.message || error));
          console.error('[MapView] Plot/location initialization failed:', error);
        }
      }
    })();
    return () => { active = false; };
  }, [farmerId, plotId]);

  // Wait for the native map to be ready before issuing camera commands.
  // A GPS fix can arrive before the native view mounts; in that case the
  // initialRegion prop will not recenter an already-mounted map.
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;

    if (coordinates.length >= 3) {
      try {
        mapRef.current.fitToCoordinates(coordinates, {
          edgePadding: { top: 48, right: 48, bottom: 210, left: 48 },
          animated: true,
        });
      } catch (error) {
        console.error('[MapView] Unable to fit saved boundary:', error);
        setLocationError('The saved boundary loaded, but the map could not zoom to it. You can move the map manually.');
      }
      return;
    }

    if (currentLocation) {
      try {
        mapRef.current.animateToRegion({
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }, 500);
      } catch (error) {
        console.error('[MapView] Unable to center on GPS fix:', error);
      }
    }
  }, [mapReady, coordinates, currentLocation]);

  const handleMapPress = (e) => {
    if (!isDrawing) return;
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setCoordinates((prev) => [...prev, { latitude, longitude }]);
  };

  const handleUndo = () => {
    setCoordinates((prev) => prev.slice(0, -1));
  };

  const handleFinishDrawing = async () => {
    if (coordinates.length < 3) {
      Alert.alert('Not Enough Points', 'Please add at least 3 points to form a polygon.');
      return;
    }

    setSaving(true);
    try {
      const geoJsonCoords = coordinates.map((c) => [c.longitude, c.latitude]);
      const closedCoords = [...geoJsonCoords, geoJsonCoords[0]];

      const validation = validatePolygon(closedCoords);
      if (!validation.isValid) {
        Alert.alert('Invalid Polygon', validation.errors.join('\n'));
        setSaving(false);
        return;
      }

      const areaHa = calculateArea(closedCoords);
      const eudr = checkEUDRArea(areaHa);

      const geojson = {
        type: 'Polygon',
        coordinates: [closedCoords],
      };

      const result = {
        geojson,
        areaHectares: areaHa,
        eudrStatus: eudr.status,
        requiresFullPolygon: eudr.requiresFullPolygon,
        vertices: coordinates.length,
      };

      navigation.navigate('FarmerForm', {
        plotData: result,
        farmerId,
        plotId,
      });
    } catch (err) {
      console.error('Map save error:', err);
      Alert.alert('Error', 'Failed to save polygon. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const captureExistingPlotEvidence = async () => {
    if (!plotId) return;
    const plot = await db.query('plots').findOne({ plot_id: plotId });
    if (!plot) {
      Alert.alert('Plot', 'Plot record was not found offline.');
      return;
    }
    navigation.navigate('EvidenceCapture', {
      entityType: 'PLOT',
      entityId: plotId,
      evidenceType: 'PHOTO',
    });
  };

  if (loadingLocation) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2e7d32" />
        <Text style={{ marginTop: 12 }}>Getting GPS location…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {plotId ? 'Edit Plot' : 'New Plot Boundary'}
        </Text>
        <Text style={styles.headerSub}>
          {isDrawing
            ? `Tap map to add points (${coordinates.length} vertices)`
            : 'Press "Start Drawing" to begin'}
        </Text>
      </View>

      <MapView
        ref={mapRef}
        onMapReady={() => setMapReady(true)}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        initialRegion={{
          ...region,
        }}
        onPress={isDrawing ? handleMapPress : undefined}
        showsUserLocation={Boolean(currentLocation)}
        showsMyLocationButton={Boolean(currentLocation)}
      >
        {coordinates.length > 2 && (
          <Polygon
            coordinates={coordinates}
            strokeColor="#2e7d32"
            fillColor="rgba(46, 125, 50, 0.3)"
            strokeWidth={2}
          />
        )}
        {coordinates.map((coord, idx) => (
          <Marker
            key={idx}
            coordinate={coord}
            pinColor="#2e7d32"
            title={`Point ${idx + 1}`}
          />
        ))}
      </MapView>

      {locationError ? <View style={styles.locationNotice}><Text style={styles.locationNoticeText}>{locationError}</Text><TouchableOpacity onPress={async () => { try { const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }); const r = { latitude: p.coords.latitude, longitude: p.coords.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }; setCurrentLocation(p.coords); setRegion(r); setLocationError(''); } catch (e) { setLocationError('Could not get GPS. You can continue by moving the map manually.'); } }}><Text style={styles.locationRetry}>Retry GPS</Text></TouchableOpacity></View> : null}
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.button, isDrawing ? styles.buttonActive : styles.buttonInactive]}
          onPress={() => setIsDrawing(!isDrawing)}
        >
          <Text style={styles.buttonText}>
            {isDrawing ? '🔴 Stop Adding Points' : '🟢 Start Drawing'}
          </Text>
        </TouchableOpacity>

        {coordinates.length > 0 && (
          <TouchableOpacity style={styles.buttonUndo} onPress={handleUndo}>
            <Text style={styles.buttonText}>↩️ Undo</Text>
          </TouchableOpacity>
        )}

        {coordinates.length >= 3 && (
          <TouchableOpacity
            style={[styles.buttonSave, saving && styles.buttonDisabled]}
            onPress={handleFinishDrawing}
            disabled={saving}
          >
            <Text style={styles.buttonText}>
              {saving ? 'Saving…' : '✅ Save Plot'}
            </Text>
          </TouchableOpacity>
        )}

        {plotId && (
          <TouchableOpacity style={styles.evidenceButton} onPress={captureExistingPlotEvidence}>
            <Text style={styles.buttonText}>📸 Plot Evidence</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.buttonCancel}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>✖️ Cancel</Text>
        </TouchableOpacity>
      </View>

      {coordinates.length >= 2 && (
        <View style={styles.areaBanner}>
          <Text style={styles.areaText}>
            Points: {coordinates.length} | Area: {calculateArea(coordinates.map(c => [c.longitude, c.latitude])).toFixed(4)} ha
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#eee' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1e3a2f' },
  headerSub: { fontSize: 14, color: '#666', marginTop: 4 },
  map: { flex: 1 },
  controls: {
    flexDirection: 'row', flexWrap: 'wrap', padding: 12, backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#eee', justifyContent: 'space-around', gap: 8,
  },
  button: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, minWidth: 100, alignItems: 'center' },
  buttonActive: { backgroundColor: '#d32f2f' },
  buttonInactive: { backgroundColor: '#2e7d32' },
  buttonUndo: { backgroundColor: '#f57c00', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  buttonSave: { backgroundColor: '#2e7d32', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  evidenceButton: { backgroundColor: '#6a1b9a', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  buttonDisabled: { opacity: 0.5 },
  buttonCancel: { backgroundColor: '#999', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  locationNotice: { padding: 10, backgroundColor: '#fff3cd', borderTopWidth: 1, borderColor: '#ead9a4' },
  locationNoticeText: { color: '#725b1d', fontSize: 13 },
  locationRetry: { color: '#247a43', fontWeight: '700', marginTop: 6 },
  areaBanner: {
    position: 'absolute', bottom: 100, left: 20, right: 20, backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 12, borderRadius: 8, alignItems: 'center',
  },
  areaText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
