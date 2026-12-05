// Native field-boundary capture using MapLibre; GeoJSON remains renderer-independent.
import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  SafeAreaView,
} from 'react-native';
import {
  Map,
  Camera,
  GeoJSONSource,
  Layer,
  Marker,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import { validatePolygon, calculateArea, checkEUDRArea } from './PolygonDrawer';
import { db } from '../../core/database';
import { parsePlotBoundaryGeoJSON } from './plot-geometry';
import { appendGpsFix, normalizeGpsFix, summarizeGpsTrace } from './gps-trace';
import { createGenerationGuard } from './lifecycle-guard';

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
  const { farmerId, plotId } = route.params || {};
  const draftId = farmerId ? `${farmerId}:${plotId || 'new'}` : null;

  const cameraRef = useRef(null);
  const gpsSubscriptionRef = useRef(null);
  const routeGenerationGuardRef = useRef(null);
  if (!routeGenerationGuardRef.current) routeGenerationGuardRef.current = createGenerationGuard();
  const gpsStartGenerationGuardRef = useRef(null);
  if (!gpsStartGenerationGuardRef.current) gpsStartGenerationGuardRef.current = createGenerationGuard();
  const draftSaveQueueRef = useRef(Promise.resolve());
  const draftSavePausedRef = useRef(false);
  const loadedDraftIdRef = useRef(null);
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
  const [draftLoadError, setDraftLoadError] = useState('');
  const [draftLoadAttempt, setDraftLoadAttempt] = useState(0);
  const [draftSaveError, setDraftSaveError] = useState('');
  const failedDraftSaveRef = useRef(null);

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
    // Invalidate permission/subscription requests that have not resolved yet.
    gpsStartGenerationGuardRef.current.invalidateCurrent();
    const subscription = gpsSubscriptionRef.current;
    gpsSubscriptionRef.current = null;
    subscription?.remove();
  };

  const startGpsCapture = async ({ resume = false } = {}) => {
    const routeGeneration = routeGenerationGuardRef.current.current();
    const startGeneration = gpsStartGenerationGuardRef.current.begin();
    const isCurrentRequest = () =>
      routeGenerationGuardRef.current.isCurrent(routeGeneration) &&
      gpsStartGenerationGuardRef.current.isCurrent(startGeneration);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!isCurrentRequest()) return;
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
          // Native callbacks may arrive after pause, navigation, or route reuse.
          if (!isCurrentRequest()) return;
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
        },
      );

      // The route can change while the native subscription promise is pending.
      // Never attach that old subscription to the newly displayed plot.
      if (!isCurrentRequest()) {
        subscription?.remove();
        return;
      }
      gpsSubscriptionRef.current = subscription;
    } catch (error) {
      if (!isCurrentRequest()) return;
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

  const enqueueDraftSave = (payload, routeGeneration, retryOf = null) => {
    const targetDraftId = draftId;
    const targetFarmerId = farmerId;
    const targetPlotId = plotId || null;
    const isCurrent = () => routeGenerationGuardRef.current.isCurrent(routeGeneration) &&
      loadedDraftIdRef.current === targetDraftId;

    draftSaveQueueRef.current = draftSaveQueueRef.current
      .catch(() => {})
      .then(async () => {
        if (!isCurrent() || draftSavePausedRef.current) return;
        // A retry is valid only while the exact failed snapshot is still current.
        // Newer queued saves may have succeeded or replaced the failure while
        // this retry waited in the serialized queue; never write stale geometry.
        if (retryOf && failedDraftSaveRef.current !== retryOf) return;
        await db.saveMappingDraft(targetDraftId, targetFarmerId, targetPlotId, payload);
        if (!isCurrent()) return;
        const failed = failedDraftSaveRef.current;
        if (failed?.draftId === targetDraftId && failed?.routeGeneration === routeGeneration) {
          failedDraftSaveRef.current = null;
        }
        setDraftSaveError('');
      })
      .catch((error) => {
        if (!isCurrent()) return;
        console.warn('[MapView] Mapping draft autosave failed:', error);
        failedDraftSaveRef.current = { draftId: targetDraftId, routeGeneration, payload };
        setDraftSaveError('Draft autosave failed. Retry saving before leaving this screen.');
      });
    return draftSaveQueueRef.current;
  };

  const retryDraftSave = () => {
    const failed = failedDraftSaveRef.current;
    if (!failed || draftSavePausedRef.current || loadedDraftIdRef.current !== failed.draftId ||
      !routeGenerationGuardRef.current.isCurrent(failed.routeGeneration)) return;
    setDraftSaveError('');
    void enqueueDraftSave(failed.payload, failed.routeGeneration, failed);
  };

  // Persist the working geometry and GPS provenance in the active user's/project's
  // SQLite database. Drafts are local-only and never enter the sync queue.
  useEffect(() => {
    if (!draftReady || !draftId || draftSavePausedRef.current || loadedDraftIdRef.current !== draftId) return;
    const routeGeneration = routeGenerationGuardRef.current.current();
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
    void enqueueDraftSave(payload, routeGeneration);
  }, [draftReady, draftId, farmerId, plotId, coordinates, gpsTrace, gpsCaptureStatus, savedCaptureMetadata, isDrawing, selectedVertex, movingVertex]);

  // The mapping screen stays mounted underneath FarmerForm. Pause autosaves
  // before handing the draft to the atomic plot-save/delete transaction, then
  // resume them if the operator returns to the map to continue editing.
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      draftSavePausedRef.current = false;
    });
    return unsubscribe;
  }, [navigation]);

  const requestCurrentLocation = async () => {
    const routeGeneration = routeGenerationGuardRef.current.current();
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
      if (permission.status !== 'granted') {
        setLocationError('Location permission is off. You can still move the map and add boundary points manually.');
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 10000,
      });
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
      const { latitude, longitude } = location.coords;
      setCurrentLocation({ latitude, longitude, accuracy: location.coords.accuracy ?? null });
      setLocationError('');
    } catch (error) {
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
      console.warn('[MapView] Current location request failed:', error);
      setLocationError('Current location is unavailable right now. You can still move the map and add boundary points manually.');
    }
  };

  useEffect(() => {
    let active = true;
    const routeGeneration = routeGenerationGuardRef.current.begin();
    loadedDraftIdRef.current = null;
    draftSavePausedRef.current = false;
    stopGpsSubscription();
    gpsTraceRef.current = [];
    setGpsTrace([]);
    setCoordinates([]);
    setSavedCaptureMetadata(null);
    setCurrentLocation(null);
    setGpsCaptureStatus('IDLE');
    setIsDrawing(false);
    setSelectedVertex(null);
    setMovingVertex(false);
    setSaving(false);
    setLocationError('');
    setDraftReady(false);
    setDraftLoadError('');
    setDraftSaveError('');
    failedDraftSaveRef.current = null;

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
            loadedDraftIdRef.current = draftId;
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
        if (active) {
          loadedDraftIdRef.current = draftId;
          setDraftReady(true);
        }
      } catch (error) {
        if (active) {
          console.error('[MapView] Mapping draft or plot load failed:', error);
          loadedDraftIdRef.current = null;
          setDraftReady(false);
          setDraftLoadError('A saved boundary could not be restored. Your saved draft is protected; retry before editing.');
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
    return () => {
      active = false;
      routeGenerationGuardRef.current.invalidate(routeGeneration);
      stopGpsSubscription();
    };
  }, [draftId, farmerId, plotId, draftLoadAttempt]);

  // Camera changes are independent of GPS acquisition and only run after the
  // native map view has mounted and its style has become available.
  useEffect(() => {
    if (!mapMounted || !mapStyleReady || !cameraRef.current) return;

    const savedCenter = centerOf(coordinates);
    if (savedCenter) {
      cameraRef.current.easeTo({ center: savedCenter, zoom: 16, duration: 500, easing: 'ease' });
      return;
    }
    if (currentLocation) {
      cameraRef.current.easeTo({
        center: [currentLocation.longitude, currentLocation.latitude],
        zoom: 15,
        duration: 500,
        easing: 'ease',
      });
    }
  }, [mapMounted, mapStyleReady, coordinates, currentLocation]);

  const handleMapPress = (event) => {
    if (gpsCaptureStatus === 'RECORDING') return;
    const lngLat = getPressedLngLat(event);
    if (!lngLat || !lngLat.every(Number.isFinite)) return;
    const [longitude, latitude] = lngLat;
    if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return;
    if (movingVertex && selectedVertex != null) {
      setCoordinates(previous => previous.map((point, index) =>
        index === selectedVertex ? [longitude, latitude] : point));
      setMovingVertex(false);
      setSelectedVertex(null);
      return;
    }
    if (!isDrawing) return;
    setCoordinates((previous) => [...previous, [longitude, latitude]]);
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
    const routeGeneration = routeGenerationGuardRef.current.current();
    if (coordinates.length < 3) {
      Alert.alert('Not Enough Points', 'Please add at least 3 points to form a polygon.');
      return;
    }

    setSaving(true);
    try {
      const closedCoords = closeRing(coordinates);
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

      // Drain the last serialized draft write before FarmerForm saves the plot
      // and deletes this draft in one SQLite transaction. Without this barrier,
      // an in-flight autosave can recreate a draft after that deletion.
      draftSavePausedRef.current = true;
      await draftSaveQueueRef.current;
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
      if (failedDraftSaveRef.current?.draftId === draftId &&
        failedDraftSaveRef.current?.routeGeneration === routeGeneration) {
        draftSavePausedRef.current = false;
        setDraftSaveError('The latest boundary could not be saved. Retry the draft save before continuing.');
        return;
      }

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
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
      // If navigation fails, keep the current draft editable and autosaving.
      draftSavePausedRef.current = false;
      console.error('[MapView] Boundary validation failed:', error);
      Alert.alert('Error', 'Failed to validate the boundary. Please try again.');
    } finally {
      if (routeGenerationGuardRef.current.isCurrent(routeGeneration)) setSaving(false);
    }
  };

  const captureExistingPlotEvidence = async () => {
    if (!plotId) return;
    const routeGeneration = routeGenerationGuardRef.current.current();
    try {
      const plot = await db.query('plots').findOne({ plot_id: plotId });
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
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
      if (!routeGenerationGuardRef.current.isCurrent(routeGeneration)) return;
      Alert.alert('Plot', 'The saved plot could not be opened on this device.');
    }
  };

  const areaHa = coordinates.length >= 3
    ? calculateArea(closeRing(coordinates))
    : 0;

  return (
    <SafeAreaView style={styles.container}>
      <View testID="field-boundary-header" style={styles.header}>
        <Text style={styles.headerTitle}>{plotId ? 'Edit Plot' : 'New Plot Boundary'}</Text>
        <Text testID="field-boundary-instruction" style={styles.headerSub}>
          {gpsCaptureStatus === 'RECORDING' ? `GPS perimeter recording · ${coordinates.length} fixes`
            : gpsCaptureStatus === 'PAUSED' ? `GPS trace paused · ${coordinates.length} fixes`
              : isDrawing ? `Tap map to add points (${coordinates.length} vertices)` : 'Choose GPS perimeter or manual drawing'}
        </Text>
      </View>

      <Map
        testID="field-boundary-map"
        style={styles.map}
        mapStyle={DEVELOPMENT_MAP_STYLE}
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
          <Marker
            key={`boundary-vertex-${index}`}
            id={`boundary-vertex-${index}`}
            lngLat={[longitude, latitude]}
            onPress={() => {
              if (!gpsTrace.length && !movingVertex) setSelectedVertex(index);
            }}
          >
            <View style={[
              styles.vertexMarker,
              selectedVertex === index && styles.vertexMarkerSelected,
            ]} />
          </Marker>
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

      {draftSaveError ? (
        <View testID="field-boundary-draft-save-notice" style={styles.locationNotice}>
          <Text style={styles.locationNoticeText}>{draftSaveError}</Text>
          <TouchableOpacity testID="field-boundary-retry-draft-save" onPress={retryDraftSave}>
            <Text style={styles.locationRetry}>Retry draft save</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {locationError ? (
        <View testID="field-boundary-location-notice" style={styles.locationNotice}>
          <Text style={styles.locationNoticeText}>{locationError}</Text>
          <TouchableOpacity testID="field-boundary-retry-gps" onPress={() => {
            const routeGeneration = routeGenerationGuardRef.current.current();
            requestCurrentLocation().catch(() => {
              if (routeGenerationGuardRef.current.isCurrent(routeGeneration)) {
                setLocationError('Could not get GPS. You can continue by moving the map manually.');
              }
            });
          }}>
            <Text style={styles.locationRetry}>Retry GPS</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.controls}>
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
        <TouchableOpacity
          testID="field-boundary-drawing-toggle"
          style={[styles.button, isDrawing ? styles.buttonActive : styles.buttonInactive]}
          disabled={gpsCaptureStatus === 'RECORDING' || gpsTrace.length > 0}
          onPress={() => setIsDrawing((value) => !value)}
        >
          <Text style={styles.buttonText}>{isDrawing ? '🔴 Stop Adding Points' : '🟢 Start Drawing'}</Text>
        </TouchableOpacity>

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

      {coordinates.length >= 2 ? (
        <View testID="field-boundary-area-summary" style={styles.areaBanner}>
          <Text style={styles.areaText}>
            Points: {coordinates.length} | Area: {areaHa.toFixed(4)} ha
          </Text>
          {currentLocation?.accuracy != null ? (
            <Text testID="field-boundary-gps-accuracy" style={styles.areaAccuracy}>GPS accuracy: ±{Math.round(currentLocation.accuracy)} m</Text>
          ) : null}
        </View>
      ) : null}
      {!draftReady ? (
        <View testID="field-boundary-draft-restore" style={styles.draftRestoreOverlay}>
          {draftLoadError ? (
            <>
              <Text style={styles.locationNoticeText}>{draftLoadError}</Text>
              <TouchableOpacity
                testID="field-boundary-retry-draft"
                style={styles.gpsButton}
                onPress={() => setDraftLoadAttempt(attempt => attempt + 1)}
              >
                <Text style={styles.buttonText}>Retry restore</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <ActivityIndicator size="large" />
              <Text style={styles.locationNoticeText}>Restoring saved boundary…</Text>
            </>
          )}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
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
  draftRestoreOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20,
    backgroundColor: 'rgba(245,245,245,0.96)', alignItems: 'center', justifyContent: 'center',
    padding: 24, gap: 14,
  },
  areaBanner: {
    position: 'absolute', bottom: 100, left: 20, right: 20, backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 12, borderRadius: 8, alignItems: 'center',
  },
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
