# Map Basemap and Offline Tiles Decision

Status: provider candidate identified; offline-download implementation is gated.

## Current implementation facts

- The mobile field-boundary screen renders MapLibre Native and stores mapping drafts/plot geometry in the local SQLite database.
- Its current style URL is `https://demotiles.maplibre.org/style.json`, explicitly marked in code as development-only.
- There is no application-level offline map-pack workflow, area download UI, pack inventory, storage/readiness status, or offline-map cleanup workflow in the current mobile implementation.
- Offline plot capture and offline basemap availability are separate capabilities. A user can continue to capture geometry manually/GPS and persist it locally without tiles, but that does not provide geographic context when disconnected.
- Keep MapLibre attribution enabled. Attribution must remain visible and usable above/clear of the field-capture controls.

## Provider assessment

### Leading no-account candidate: OpenFreeMap

OpenFreeMap publishes MapLibre-compatible styles, including Liberty and Bright, and documents use from MapLibre Native mobile applications. Its published offline-download terms currently allow each user-initiated download to contain no more than 3,000 tiles and 50 MB, with no more than four parallel requests and a unique application User-Agent. Larger areas must be split into separate user-started downloads within those limits or agreed with the provider.

This makes OpenFreeMap a stronger initial candidate than the public OpenStreetMap standard raster tile endpoint for a small, explicitly bounded offline-area workflow. It is not yet approved as the production provider: service availability is best-effort, coverage/detail for target rural Ethiopian operating areas must be checked, and commercial service continuity must be assessed before relying on it for paying organizations.

### Do not use the public OSM standard tile endpoint for downloads

The OSM Foundation explicitly prohibits bulk/prefetch downloads and offline-map features on `tile.openstreetmap.org`. OSM data licensing does not grant unrestricted use of the Foundation's community-funded tile servers. Do not implement offline downloads against that endpoint, and do not proxy it as a workaround.

### MapLibre capability and unresolved constraint

MapLibre React Native v11 exposes `OfflineManager.createPack`, `getPacks`, `getPack`, `invalidatePack`, `deletePack`, progress/error listeners, and a tile-count limit. The v11 API uses `mapStyle`, bounds in `[west, south, east, north]` order, and UUID pack IDs.

The documented React Native API does not expose a setting to cap offline download concurrency at the OpenFreeMap limit of four requests. Do not assume that starting one pack at a time guarantees four-or-fewer in-flight HTTP requests: pack concurrency is controlled below the application-level queue. Before enabling OpenFreeMap downloads, verify the native downloader's actual concurrency or add a supported native-level cap, and verify the provider's User-Agent requirement is met on Android. If that cannot be demonstrated, obtain written provider approval or use a tile source/delivery method whose terms and concurrency can be met.

PMTiles is a possible later distribution format, but it is not a drop-in replacement for MapLibre offline packs: current MapLibre Native documentation says PMTiles sources do not support offline-pack downloads or ambient caching. Do not switch to PMTiles without a tested local-file/style delivery design.

## Decision

1. Keep the current demo style development-only; do not ship it as the production basemap.
2. Carry OpenFreeMap Liberty as the leading no-account pilot candidate, not as a final production commitment.
3. Do not enable offline pack downloads until the four-request limit, unique User-Agent, tile/size caps, attribution, rural coverage, and offline reopen behavior are verified.
4. Keep geometry capture, draft persistence, GPS provenance, and plot saving independent of basemap/network availability.
5. Make the provider/style configurable so the application can move to a self-hosted or contracted provider without changing plot geometry or business records.
6. Treat the first Android build as a native diagnostic build. It can validate MapLibre module initialization, rendering, gestures, and field-boundary workflow; it cannot prove offline basemap support until an authorized pack has been downloaded and reopened in airplane mode.

## Acceptance gates before offline maps are called ready

- A provider contract and usage limits are recorded, including offline rights and the required request concurrency/User-Agent.
- Style, glyphs, sprites, vector tiles, and attribution all load for target Ethiopian pilot locations.
- The app estimates/restricts each download to provider limits before starting it.
- Download progress, interruption/resume behavior, errors, pack inventory, deletion, and available-storage checks are implemented.
- A completed pack survives app restart and renders in airplane mode at the supported zoom range.
- Missing tiles are clearly distinguished from missing plot geometry; capture remains possible without a basemap.
- No user data, farmer identity, plot geometry, or precise location is sent to the tile provider as metadata.

## References checked on 8 December 2026

- OpenFreeMap quick start and mobile offline limits: https://openfreemap.org/quick_start/
- OpenFreeMap terms, including offline downloads: https://openfreemap.org/tos/
- OSM Foundation tile usage policy: https://operations.osmfoundation.org/policies/tiles/
- MapLibre React Native OfflineManager: https://maplibre.org/maplibre-react-native/docs/modules/offline-manager/
- MapLibre React Native v11 migration: https://maplibre.org/maplibre-react-native/docs/setup/migrations/v11/
- MapLibre React Native Map props, including attribution: https://maplibre.org/maplibre-react-native/docs/components/map/
- MapLibre Native PMTiles limitations: https://maplibre.org/maplibre-native/android/examples/data/PMTiles/
