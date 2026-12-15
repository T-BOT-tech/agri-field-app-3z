// Native field-boundary capture using MapLibre; GeoJSON remains renderer-independent.
import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Map,
  Camera,
  GeoJSONSource,
  Layer,
  Marker,
  ViewAnnotation,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import { validatePolygon, calculateArea, checkEUDRArea, normalizePolygonWinding } from './PolygonDrawer';
import { db } from '../../core/database';
import { parsePlotBoundaryGeoJSON } from './plot-geometry';
import { appendGpsFix, normalizeGpsFix, summarizeGpsTrace, MAX_GPS_TRACE_FIXES } from './gps-trace';

// Temporary development style only. Select and validate a production style/tile
// provider, attribution and offline rights before a production release.
const DEVELOPMENT_MAP_STYLE = 'https://demotiles.maplibre.org/style.json';
const DEFAULT_CENTER = [38.74, 9.03];

function closeRing(coordinates) {
  if (coordinates.length < 3) return [];
  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  return last && first[0] === last[0] && first[1] === last[1]
    ? coordinates
    : [...coordinates, first];
}

function centerOf(coordinates) {
  if (!coordinates.length) return null;
  const points = coordinates.length > 1 &&
    coordinates[0][0] === coordinates[coordinates.length - 1][0] &&
    coordinates[0][1] === coordinates[coordinates.length - 1][1]
    ? coordinates.slice(0, -1)
    : coordinates;
  if (!points.length) return null;
  const total = points.reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1]], [0, 0]);
  return [total[0] / points.length, total[1] / points.length];
}

function getPressedLngLat(event) {
  const value = event?.nativeEvent?.lngLat;
  if (Array.isArray(value)) return value;
  if (value && Number.isFinite(value.lng) && Number.isFinite(value.lat)) return [value.lng, value.lat];
  if (value && Number.isFinite(value.longitude) && Number.isFinite(value.latitude)) return [value.longitude, value.latitude];
  return null;
}

export default function MapViewScreen({ route }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { farmerId, plotId } = route.params || {};
  const draftId = farmerId ? `${farmerId}:${plotId || 'new'}` : null;

  const cameraRef = useRef(null);
  const gpsSubscriptionRef = useRef(null);
  const gpsCaptureGenerationRef = useRef(0);
  const draftSaveQueueRef = useRef(Promise.resolve());
  const gpsTraceRef = useRef([]);
  const [gpsTrace, setGpsTrace] = useState([]);
  const [gpsCaptureStatus, setGpsCaptureStatus] = useState('IDLE');
  const [savedCaptureMetadata, setSavedCaptureMetadata] = useState(null);
  const [coordinates, setCoordinates] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [selectedVertex, setSelectedVertex] = useState(null);
  const [movingVertex, setMovingVertex] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mapMounted, setMapMounted] = useState(false);
  const [mapStyleReady, setMapStyleReady] = useState(false);
  const [mapStyleError, setMapStyleError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [draftReady, setDraftReady] = useState(false);

  const boundaryData = useMemo(() => {
    let geometry = null;
    if (coordinates.length >= 3) {
      geometry = { type: 'Polygon', coordinates: [closeRing(coordinates)] };
    } else if (coordinates.length >= 2) {
      geometry = { type: 'LineString', coordinates };
    }
    return {
      type: 'FeatureCollection',
      features: geometry ? [{ type: 'Feature', properties: { kind: 'boundary' }, geometry }] : [],
    };
  }, [coordinates]);

  const stopGpsSubscription = () => {
    // Invalidate any permission/watch request still awaiting the native API.
    gpsCaptureGenerationRef.current += 1;
    gpsSubscriptionRef.current?.remove();
    gpsSubscriptionRef.current = null;
  };

  const startGpsCapture = async ({ resume = false } = {}) => {
    if (resume && gpsTraceRef.current.length >= MAX_GPS_TRACE_FIXES) {
      setLocationError(`GPS trace reached its ${MAX_GPS_TRACE_FIXES}-fix limit. Finish and save this boundary before starting another.`);
      return;
    }
    const generation = ++gpsCaptureGenerationRef.current;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (generation !== gpsCaptureGenerationRef.current) return;
      if (permission.status !== 'granted') {
        setLocationError('Location permission is off. GPS perimeter recording is unavailable; manual map drawing still works.');
        return;
      }
      if (!resume && coordinates.length > 0) {
        Alert.alert('Existing boundary', 'Save or clear the current boundary before starting a new GPS perimeter trace.');
        return;
      }
      if (!resume) {
        gpsTraceRef.current = [];
        setGpsTrace([]);
        setCoordinates([]);
      }
      setIsDrawing(false);
      setLocationError('');
      setGpsCaptureStatus('RECORDING');
      const subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 1, timeInterval: 2000 },
        (location) => {
          if (generation !== gpsCaptureGenerationRef.current) return;
          const fix = normalizeGpsFix(location);
          if (!fix) return;
          const previous = gpsTraceRef.current;
          const next = appendGpsFix(previous, fix);
          if (next.length === previous.length) return;
          gpsTraceRef.current = next;
          setGpsTrace(next);
          setCoordinates(next.map(point => point.coordinate));
          setCurrentLocation({
            longitude: fix.coordinate[0], latitude: fix.coordinate[1], accuracy: fix.accuracyMeters,
          });
          if (next.length >= MAX_GPS_TRACE_FIXES) {
            stopGpsSubscription();
            setGpsCaptureStatus('PAUSED');
            setLocationError(`GPS trace reached its ${MAX_GPS_TRACE_FIXES}-fix limit and was paused. Finish and save this boundary to avoid exceeding the supported polygon size.`);
          }
        },
      );
      // Pause, finish, or unmount may have happened while native watch setup
      // was pending. Never attach a late subscription after cancellation.
      if (generation !== gpsCaptureGenerationRef.current) {
        subscription?.remove();
        return;
      }
      gpsSubscriptionRef.current = subscription;
    } catch (error) {
      if (generation !== gpsCaptureGenerationRef.current) return;
      stopGpsSubscription();
      setGpsCaptureStatus(resume && gpsTraceRef.current.length ? 'PAUSED' : 'IDLE');
      setLocationError(`GPS recording could not start: ${String(error?.message || error)}. Manual drawing remains available.`);
    }
  };

  const pauseGpsCapture = () => {
    stopGpsSubscription();
    setGpsCaptureStatus('PAUSED');
  };

  const finishGpsCapture = () => {
    stopGpsSubscription();
    setGpsCaptureStatus('COMPLETE');
  };

  useEffect(() => () => stopGpsSubscription(), []);

  // Persist the working geometry and GPS provenance in the active user's/project's
  // SQLite database. Drafts are local-only and never enter the sync queue.
  useEffect(() => {
    if (!draftReady || !draftId) return;
    const payload = {
      coordinates,
      gpsTrace,
      gpsCaptureStatus,
      savedCaptureMetadata,
      isDrawing,
      selectedVertex,
      movingVertex,
      savedAt: new Date().toISOString(),
    };
    // Serialize writes for this screen so a slower earlier SQLite write can
    // never finish after a newer snapshot and replace it with stale geometry.
    draftSaveQueueRef.current = draftSaveQueueRef.current
      .catch(() => {})
      .then(() => db.saveMappingDraft(draftId, farmerId, plotId || null, payload))
      .catch((error) => {
        console.warn('[MapView] Mapping draft autosave failed:', error);
        setLocationError('Draft autosave failed. Keep this screen open and retry before leaving.');
      });
  }, [draftReady, draftId, farmerId, plotId, coordinates, gpsTrace, gpsCaptureStatus, savedCaptureMetadata, isDrawing, selectedVertex, movingVertex]);

  const requestCurrentLocation = async ({ addPoint = false, center = false } = {}) => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      setLocationError('Location permission is off. You can still move the map and add boundary points manually.');
      return;
    }
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 10000,
    });
    const { latitude, longitude } = location.coords;
    const fix = normalizeGpsFix(location);
    setCurrentLocation({ latitude, longitude, accuracy: location.coords.accuracy ?? null });
    if (addPoint) {
      if (gpsCaptureStatus === 'RECORDING' || gpsTrace.length) {
        setLocationError('Finish or clear the GPS perimeter trace before adding a separate GPS point.');
        return;
      }
      if (coordinates.length >= 1999) {
        setLocationError('Boundary reached the 1,999-vertex limit.');
        return;
      }
      const proposed = [...coordinates, [longitude, latitude]];
      if (proposed.length >= 3) {
        const check = validatePolygon(closeRing(proposed));
        if (check.errors.some(error => error.includes('self-intersects'))) {
          setLocationError('The GPS point would make the boundary cross itself and was not added.');
          return;
        }
      }
      setCoordinates(proposed);
      setIsDrawing(true);
      setSavedCaptureMetadata({ mode: 'MIXED_GPS_MANUAL', lastGpsFix: fix, capturedAt: new Date().toISOString() });
    }
    if (center && cameraRef.current && mapStyleReady) {
      cameraRef.current.easeTo({ center: [longitude, latitude], zoom: 17, duration: 500, easing: 'ease', padding: { top: 72, right: 24, bottom: 170, left: 24 } });
    }
    setLocationError('');
  };

  useEffect(() => {
    let active = true;

    async function loadSavedPlot() {
      try {
        if (draftId) {
          const draft = await db.loadMappingDraft(draftId, farmerId);
          if (!active) return;
          if (draft?.payload) {
            const payload = draft.payload;
            const restoredTrace = Array.isArray(payload.gpsTrace) ? payload.gpsTrace : [];
            gpsTraceRef.current = restoredTrace;
            setGpsTrace(restoredTrace);
            setCoordinates(Array.isArray(payload.coordinates) ? payload.coordinates : []);
            setSavedCaptureMetadata(payload.savedCaptureMetadata || null);
            setIsDrawing(Boolean(payload.isDrawing));
            setSelectedVertex(Number.isInteger(payload.selectedVertex) ? payload.selectedVertex : null);
            setMovingVertex(Boolean(payload.movingVertex));
            // A process restart must never silently resume location tracking.
            setGpsCaptureStatus(payload.gpsCaptureStatus === 'RECORDING' ? 'PAUSED' : (payload.gpsCaptureStatus || 'IDLE'));
            setDraftReady(true);
            return;
          }
        }
        if (plotId) {
          const plot = await db.query('plots').findOne({ plot_id: plotId });
          if (!active) return;
          if (plot?.geojson_data) {
            const feature = parsePlotBoundaryGeoJSON(plot.geojson_data);
            if (!feature) {
              setLocationError('This saved boundary is invalid or contains unsupported interior rings. You can redraw it without changing the saved record.');
            } else {
              setCoordinates(feature.geometry.coordinates[0].slice(0, -1));
              setSavedCaptureMetadata(
                feature.properties?.capture && typeof feature.properties.capture === 'object'
                  ? feature.properties.capture
                  : null,
              );
            }
          }
        }
        if (active) setDraftReady(true);
      } catch (error) {
        if (active) {
          console.error('[MapView] Mapping draft or plot load failed:', error);
          setLocationError('A saved mapping draft could not be restored. Your existing plot remains unchanged.');
          setDraftReady(true);
        }
      }
    }

    async function loadCurrentLocation() {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!active) return;
        if (permission.status !== 'granted') {
          setLocationError('Location permission is off. You can still move the map and add boundary points manually.');
          return;
        }
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000,
        });
        if (!active) return;
        setCurrentLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy ?? null,
        });
      } catch (error) {
        if (active) {
          console.warn('[MapView] GPS initialization unavailable:', error);
          setLocationError('GPS is unavailable right now. Move the map to the field and add boundary points manually.');
        }
      }
    }

    void loadSavedPlot();
    void loadCurrentLocation();
    return () => { active = false; };
  }, [farmerId, plotId, draftId]);

  // Camera changes are independent of GPS acquisition and only run after the
  // native map view has mounted and its style has become available.
  useEffect(() => {
    if (!mapMounted || !mapStyleReady || !cameraRef.current) return;

    const savedCenter = centerOf(coordinates);
    if (savedCenter) {
      cameraRef.current.easeTo({ center: savedCenter, zoom: 16, duration: 500, easing: 'ease', padding: { top: 72, right: 24, bottom: 170, left: 24 } });
      return;
    }
    if (currentLocation) {
      cameraRef.current.easeTo({
        center: [currentLocation.longitude, currentLocation.latitude],
        zoom: 15,
        duration: 500,
        easing: 'ease',
        padding: { top: 72, right: 24, bottom: 170, left: 24 },
      });
    }
  }, [mapMounted, mapStyleReady, coordinates, currentLocation]);

  const handleMapPress = (event) => {
    if (gpsCaptureStatus === 'RECORDING') return;
    const lngLat = getPressedLngLat(event);
    if (!lngLat || !lngLat.every(Number.isFinite)) return;
    const [longitude, latitude] = lngLat;
    if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return;
    if (!movingVertex && coordinates.length >= 1999) {
      setLocationError('Boundary reached the 1,999-vertex limit. Save this boundary before adding more points.');
      return;
    }
    if (movingVertex && selectedVertex != null) {
      const proposed = coordinates.map((point, index) =>
        index === selectedVertex ? [longitude, latitude] : point);
      if (proposed.length >= 3) {
        const check = validatePolygon(closeRing(proposed));
        if (!check.isValid) {
          setLocationError(check.errors.join(' '));
          return;
        }
      }
      setCoordinates(proposed);
      setMovingVertex(false);
      setSelectedVertex(null);
      setLocationError('');
      return;
    }
    if (!isDrawing) return;
    const proposed = [...coordinates, [longitude, latitude]];
    if (proposed.length >= 3) {
      const check = validatePolygon(closeRing(proposed));
      if (check.errors.some(error => error.includes('self-intersects'))) {
        setLocationError('That point would make the boundary cross itself. Choose another location.');
        return;
      }
    }
    setCoordinates(proposed);
    setLocationError('');
  };

  const removeSelectedVertex = () => {
    if (selectedVertex == null || gpsTrace.length) return;
    if (coordinates.length <= 3) {
      Alert.alert('Boundary needs three points', 'A polygon must keep at least three distinct vertices.');
      return;
    }
    setCoordinates(previous => previous.filter((_, index) => index !== selectedVertex));
    setSelectedVertex(null);
  };

  const handleUndo = () => {
    if (gpsTraceRef.current.length) {
      const next = gpsTraceRef.current.slice(0, -1);
      gpsTraceRef.current = next;
      setGpsTrace(next);
      setCoordinates(next.map(point => point.coordinate));
      return;
    }
    setCoordinates((previous) => previous.slice(0, -1));
    setSelectedVertex(null);
  };

  const handleFinishDrawing = async () => {
    if (coordinates.length < 3) {
      Alert.alert('Not Enough Points', 'Please add at least 3 points to form a polygon.');
      return;
    }

    setSaving(true);
    try {
      // Flush the latest screen snapshot before navigating. FarmerForm commits
      // the plot and deletes this draft atomically; an outstanding autosave
      // must not recreate an older draft after that transaction.
      if (draftId) {
        await draftSaveQueueRef.current;
        await db.saveMappingDraft(draftId, farmerId, plotId || null, {
          coordinates,
          gpsTrace,
          gpsCaptureStatus,
          savedCaptureMetadata,
          isDrawing,
          selectedVertex,
          movingVertex,
          savedAt: new Date().toISOString(),
        });
      }
      const closedCoords = normalizePolygonWinding(closeRing(coordinates));
      const validation = validatePolygon(closedCoords);
      if (!validation.isValid) {
        Alert.alert('Invalid Polygon', validation.errors.join('\n'));
        return;
      }

      const areaHa = calculateArea(closedCoords);
      const eudr = checkEUDRArea(areaHa);
      const capture = gpsTrace.length
        ? { ...summarizeGpsTrace(gpsTrace), trace: gpsTrace }
        : savedCaptureMetadata
          ? {
            ...savedCaptureMetadata,
            lastEditedAt: new Date().toISOString(),
            editMode: 'MANUAL_VERTEX_EDIT',
          }
          : { mode: 'MANUAL_MAP', capturedAt: new Date().toISOString() };
      const geojson = {
        type: 'Feature',
        properties: { capture },
        geometry: { type: 'Polygon', coordinates: [closedCoords] },
      };

      navigation.navigate('FarmerForm', {
        plotData: {
          geojson,
          areaHectares: areaHa,
          eudrStatus: eudr.status,
          requiresFullPolygon: eudr.requiresFullPolygon,
          vertices: coordinates.length,
        },
        farmerId,
        plotId,
        mappingDraftId: draftId,
      });
    } catch (error) {
      console.error('[MapView] Boundary validation failed:', error);
      Alert.alert('Error', 'Failed to validate the boundary. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const captureExistingPlotEvidence = async () => {
    if (!plotId) return;
    try {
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
    } catch (error) {
      Alert.alert('Plot', 'The saved plot could not be opened on this device.');
    }
  };

  const areaHa = coordinates.length >= 3
    ? calculateArea(closeRing(coordinates))
    : 0;

  return (
    <SafeAreaView testID="screen-map" style={styles.container}>
      <View testID="field-boundary-header" style={styles.header}>
        <Text style={styles.headerTitle}>{plotId ? 'Edit Plot' : 'New Plot Boundary'}</Text>
        <Text testID="field-boundary-instruction" style={styles.headerSub}>
          {gpsCaptureStatus === 'RECORDING' ? `GPS perimeter recording · ${coordinates.length} fixes`
            : gpsCaptureStatus === 'PAUSED' ? `GPS trace paused · ${coordinates.length} fixes`
              : isDrawing ? (coordinates.length >= 3 ? `Tap map to add points, or select a vertex to move (${coordinates.length})` : `Tap map to add points (${coordinates.length} vertices)`) : 'Choose GPS perimeter or manual drawing'}
        </Text>
      </View>

      <Map
        testID="field-boundary-map"
        style={styles.map}
        mapStyle={DEVELOPMENT_MAP_STYLE}
        // Diagnostic Android renderer fallback: MapLibre v11 defaults to GLSurfaceView.
        // TextureView can avoid surface-composition conflicts with React Native overlays.
        androidView="texture"
        contentInset={{ top: 72, right: 20, bottom: 180, left: 20 }}
        attribution={true}
        logo={true}
        onLayout={() => setMapMounted(true)}
        onDidFinishLoadingMap={() => {
          setMapStyleReady(true);
          setMapStyleError('');
        }}
        onDidFailLoadingMap={() => {
          setMapStyleReady(false);
          setMapStyleError('Map tiles or style could not load. Check connectivity; your boundary controls remain available.');
        }}
        onPress={(isDrawing || movingVertex) && gpsCaptureStatus !== 'RECORDING' ? handleMapPress : undefined}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: DEFAULT_CENTER, zoom: 7 }}
        />

        <GeoJSONSource id="plot-boundary-source" data={boundaryData}>
          <Layer
            id="plot-boundary-fill"
            type="fill"
            source="plot-boundary-source"
            paint={{ 'fill-color': '#2e7d32', 'fill-opacity': 0.24 }}
          />
          <Layer
            id="plot-boundary-line"
            type="line"
            source="plot-boundary-source"
            paint={{ 'line-color': '#2e7d32', 'line-width': 3 }}
          />
        </GeoJSONSource>

        {coordinates.map(([longitude, latitude], index) => (
          <ViewAnnotation
            key={`boundary-vertex-${index}`}
            id={`boundary-vertex-${index}`}
            lngLat={[longitude, latitude]}
            draggable={!gpsTrace.length && gpsCaptureStatus !== 'RECORDING'}
            onPress={() => {
              if (!gpsTrace.length && !movingVertex) setSelectedVertex(index);
            }}
            onDragEnd={(event) => {
              const nextPoint = getPressedLngLat(event);
              if (!nextPoint || !nextPoint.every(Number.isFinite)) return;
              const proposed = coordinates.map((point, pointIndex) => pointIndex === index ? nextPoint : point);
              if (proposed.length >= 3) {
                const check = validatePolygon(closeRing(proposed));
                if (!check.isValid) {
                  setLocationError(check.errors.join(' '));
                  return;
                }
              }
              setCoordinates(proposed);
              setSelectedVertex(index);
              setLocationError('');
            }}
          >
            <View style={[
              styles.vertexMarker,
              selectedVertex === index && styles.vertexMarkerSelected,
            ]} />
          </ViewAnnotation>
        ))}

        {currentLocation ? (
          <Marker lngLat={[currentLocation.longitude, currentLocation.latitude]}>
            <View style={styles.currentLocationMarker} />
          </Marker>
        ) : null}
      </Map>

      {mapStyleError ? (
        <View testID="field-boundary-map-error" style={styles.locationNotice}>
          <Text style={styles.locationNoticeText}>{mapStyleError}</Text>
        </View>
      ) : null}

      {locationError ? (
        <View testID="field-boundary-location-notice" style={styles.locationNotice}>
          <Text style={styles.locationNoticeText}>{locationError}</Text>
          <TouchableOpacity testID="field-boundary-retry-gps" onPress={() => {
            requestCurrentLocation().catch(() => {
              setLocationError('Could not get GPS. You can continue by moving the map manually.');
            });
          }}>
            <Text style={styles.locationRetry}>Retry GPS</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={[styles.controls, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
        {coordinates.length >= 2 ? (
          <View testID="field-boundary-area-summary" style={styles.areaBanner}>
            <Text style={styles.areaText}>Points: {coordinates.length} | Area: {areaHa.toFixed(4)} ha</Text>
            {currentLocation?.accuracy != null ? <Text testID="field-boundary-gps-accuracy" style={styles.areaAccuracy}>GPS accuracy: ±{Math.round(currentLocation.accuracy)} m</Text> : null}
            {currentLocation?.accuracy != null && currentLocation.accuracy > 20 ? <Text testID="field-boundary-gps-warning" style={styles.gpsWarning}>Weak GPS accuracy (±{Math.round(currentLocation.accuracy)} m). Wait for a clearer signal or use manual points.</Text> : null}
          </View>
        ) : null}
        {gpsCaptureStatus === 'IDLE' ? (
          <TouchableOpacity testID="field-boundary-gps-start" style={styles.gpsButton} onPress={() => startGpsCapture()}>
            <Text style={styles.buttonText}>◎ Start GPS perimeter</Text>
          </TouchableOpacity>
        ) : null}
        {gpsCaptureStatus === 'COMPLETE' ? (
          <TouchableOpacity testID="field-boundary-gps-continue" style={styles.gpsButton} onPress={() => startGpsCapture({ resume: true })}>
            <Text style={styles.buttonText}>▶ Continue GPS trace</Text>
          </TouchableOpacity>
        ) : null}
        {gpsCaptureStatus === 'RECORDING' ? (
          <TouchableOpacity testID="field-boundary-gps-pause" style={styles.buttonUndo} onPress={pauseGpsCapture}>
            <Text style={styles.buttonText}>Ⅱ Pause GPS</Text>
          </TouchableOpacity>
        ) : null}
        {gpsCaptureStatus === 'PAUSED' ? (
          <TouchableOpacity testID="field-boundary-gps-resume" style={styles.gpsButton} onPress={() => startGpsCapture({ resume: true })}>
            <Text style={styles.buttonText}>▶ Resume GPS</Text>
          </TouchableOpacity>
        ) : null}
        {gpsCaptureStatus === 'RECORDING' || gpsCaptureStatus === 'PAUSED' ? (
          <TouchableOpacity testID="field-boundary-gps-finish" style={styles.buttonSave} onPress={finishGpsCapture}>
            <Text style={styles.buttonText}>✓ Finish GPS trace</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity testID="field-boundary-center-me" style={styles.gpsButton} onPress={() => requestCurrentLocation({ center: true }).catch(() => setLocationError('Could not get GPS. You can still move the map manually.'))}>
          <Text style={styles.buttonText}>◎ Center on me</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="field-boundary-add-gps-point" style={styles.gpsButton} disabled={gpsCaptureStatus === 'RECORDING' || gpsTrace.length > 0} onPress={() => requestCurrentLocation({ addPoint: true }).catch(() => setLocationError('Could not get a GPS point. You can add a point manually.'))}>
          <Text style={styles.buttonText}>＋ Add GPS point</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="field-boundary-drawing-toggle"
          style={[styles.button, isDrawing ? styles.buttonActive : styles.buttonInactive]}
          disabled={gpsCaptureStatus === 'RECORDING' || gpsTrace.length > 0}
          onPress={() => setIsDrawing((value) => !value)}
        >
          <Text style={styles.buttonText}>{isDrawing ? '🔴 Stop Adding Points' : '🟢 Start Drawing'}</Text>
        </TouchableOpacity>

        {coordinates.length > 0 ? (
          <TouchableOpacity testID="field-boundary-clear-all" style={styles.buttonCancel} onPress={() => Alert.alert('Clear boundary?', 'Remove all current vertices and GPS trace points?', [{ text: 'Keep boundary', style: 'cancel' }, { text: 'Clear all', style: 'destructive', onPress: () => { stopGpsSubscription(); setCoordinates([]); setGpsTrace([]); gpsTraceRef.current = []; setSelectedVertex(null); setMovingVertex(false); setIsDrawing(true); setGpsCaptureStatus('IDLE'); setSavedCaptureMetadata(null); setLocationError(''); } }])}>
            <Text style={styles.buttonText}>Clear all</Text>
          </TouchableOpacity>
        ) : null}
        {coordinates.length > 0 ? (
          <TouchableOpacity testID="field-boundary-undo" style={styles.buttonUndo} onPress={handleUndo}>
            <Text style={styles.buttonText}>↩️ Undo</Text>
          </TouchableOpacity>
        ) : null}
        {selectedVertex != null && !gpsTrace.length ? (
          <>
            <TouchableOpacity testID="field-boundary-vertex-move" style={styles.gpsButton} onPress={() => {
              setIsDrawing(false);
              setMovingVertex(true);
            }}>
              <Text style={styles.buttonText}>Move point {selectedVertex + 1}</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="field-boundary-vertex-remove" style={styles.buttonUndo} onPress={removeSelectedVertex}>
              <Text style={styles.buttonText}>Remove point {selectedVertex + 1}</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {coordinates.length >= 3 && gpsCaptureStatus !== 'RECORDING' && gpsCaptureStatus !== 'PAUSED' ? (
          <TouchableOpacity
            testID="field-boundary-save"
            style={[styles.buttonSave, saving && styles.buttonDisabled]}
            onPress={handleFinishDrawing}
            disabled={saving}
          >
            <Text style={styles.buttonText}>{saving ? 'Saving…' : '✅ Save Plot'}</Text>
          </TouchableOpacity>
        ) : null}

        {plotId ? (
          <TouchableOpacity testID="field-boundary-evidence" style={styles.evidenceButton} onPress={captureExistingPlotEvidence}>
            <Text style={styles.buttonText}>📸 Plot Evidence</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity testID="field-boundary-cancel" style={styles.buttonCancel} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>✖️ Cancel</Text>
        </TouchableOpacity>
      </View>


    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  gpsWarning: { color: '#ffe0a3', fontSize: 11, marginTop: 4, textAlign: 'center' },
  header: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#eee' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1e3a2f' },
  headerSub: { fontSize: 14, color: '#666', marginTop: 4 },
  map: { flex: 1 },
  controls: {
    flexDirection: 'row', flexWrap: 'wrap', padding: 12, paddingBottom: 24, backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#eee', justifyContent: 'space-around', gap: 8, paddingTop: 12,
  },
  button: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, minWidth: 100, alignItems: 'center' },
  buttonActive: { backgroundColor: '#d32f2f' },
  gpsButton: { backgroundColor: '#1565c0', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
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
  areaBanner: { width: '100%', backgroundColor: 'rgba(0,0,0,0.78)', padding: 10, borderRadius: 8, alignItems: 'center', marginBottom: 4 },
  areaText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  areaAccuracy: { color: '#fff', fontSize: 11, marginTop: 4 },
  currentLocationMarker: {
    width: 16, height: 16, borderRadius: 8, backgroundColor: '#1976d2',
    borderWidth: 3, borderColor: '#fff',
  },
  vertexMarker: {
    width: 14, height: 14, borderRadius: 7, backgroundColor: '#2e7d32',
    borderWidth: 2, borderColor: '#fff',
  },
  vertexMarkerSelected: { backgroundColor: '#f57c00', width: 18, height: 18, borderRadius: 9 },
});
