# Map Basemap and Offline Tiles Decision

Status: native request policy implemented in source; offline-pack feature remains gated.

## Current implementation facts

- The mobile field-boundary screen renders MapLibre Native and stores mapping drafts/plot geometry in the local SQLite database.
- Its current style URL is `https://demotiles.maplibre.org/style.json`, explicitly marked in code as development-only.
- There is no application-level offline map-pack workflow, area download UI, pack inventory, storage/readiness status, or offline-map cleanup workflow in the current mobile implementation.
- Offline plot capture and offline basemap availability are separate capabilities. A user can continue to capture geometry manually/GPS and persist it locally without tiles, but that does not provide geographic context when disconnected.
- Map attribution and the MapLibre logo are explicitly enabled in the field-boundary map.

## Provider assessment

### Leading no-account candidate: OpenFreeMap

OpenFreeMap publishes MapLibre-compatible styles, including Liberty and Bright. Its published offline-download terms currently limit each user-started download to 3,000 tiles and 50 MB, require no more than four parallel requests, and require a unique application User-Agent. Larger areas need separate user-started downloads within those limits or prior provider agreement.

This makes OpenFreeMap a stronger initial candidate than the public OpenStreetMap standard raster tile endpoint for a small, explicitly bounded offline-area workflow. It is not yet approved as the production provider: service availability is best-effort, coverage/detail for target rural Ethiopian operating areas must be checked, and commercial service continuity must be assessed before relying on it for paying organizations.

### Do not use the public OSM standard tile endpoint for downloads

The OSM Foundation explicitly prohibits bulk/prefetch downloads and offline-map features on `tile.openstreetmap.org`. OSM data licensing does not grant unrestricted use of the Foundation's community-funded tile servers. Do not implement offline downloads against that endpoint, and do not proxy it as a workaround.

## Native request-policy investigation and implementation

The pinned stack is `@maplibre/maplibre-react-native@11.5.2` with MapLibre Native Android `13.6.1`.

Findings from the pinned upstream sources:

- MapLibre Native's offline downloader reads the `max-concurrent-requests` property from its online file source and defaults to 20 when unset.
- The React Native OfflineManager API exposes pack creation, progress, tile-count limits, pause/resume and deletion, but does not expose that core property.
- Android MapLibre Native provides the public `HttpRequestUtil.setOkHttpClient(Call.Factory)` hook. The default native HTTP client sends a generic MapLibre User-Agent and sets a per-host dispatcher limit of 20.
- OkHttp's dispatcher supports both a global asynchronous request cap and a per-host cap.

### Agri Field implementation

A guarded Expo config plugin, `mobile/plugins/withMapLibreNetworkPolicy.js`, configures the Android MapLibre React Native package during prebuild:

- Installs a custom MapLibre OkHttp client through the native `HttpRequestUtil` hook.
- Caps MapLibre HTTP calls at four concurrently globally and four per host.
- Replaces the generic native User-Agent with `AgriField/1.0 (Android)`.
- Applies only to the pinned MapLibre React Native 11.5.2 package. It fails closed on an unexpected package version or changed native entry point instead of silently skipping the policy.
- Is idempotent across repeated Expo prebuild runs.
- Does not modify the app's Worker/API networking clients.

This is deliberately a global cap on MapLibre resource requests, not only offline downloads. It is stricter than the per-host limit and avoids exceeding four when a style references more than one host. It may reduce online map tile loading throughput; that trade-off must be measured on the diagnostic Android build.

The plugin is source-implemented and unit-tested, but it has not yet been run through Expo prebuild or compiled by Gradle. The effective request count and User-Agent therefore remain **not device-verified**.

## Remaining provider compliance gates

Concurrency and User-Agent now have an implementation path, but OpenFreeMap downloads must remain disabled until all these points are verified:

1. Confirm the provider's current terms and obtain written clarification if its 50 MB cap applies to the full pack payload (including style, glyphs, sprites and non-tile resources).
2. Enforce both the 3,000-tile and 50 MB per-user-started-pack limits. MapLibre's tile-count limit alone does not enforce the 50 MB byte limit. A progress-event check that pauses only after a threshold is crossed is not sufficient evidence of a hard byte cap unless overshoot is bounded.
3. Verify that the custom User-Agent is actually present on requests to every provider host.
4. Verify no more than four MapLibre HTTP requests are in flight while downloads run, including when the style references multiple hosts.
5. Verify style, glyphs, sprites, vector tiles, and attribution load for target rural Ethiopian pilot locations.
6. Implement user-initiated bounded-area selection, preflight estimation, download progress, interruption/recovery, pack inventory, deletion, storage checks and offline readiness.
7. Verify a completed pack survives app restart and renders in airplane mode at the supported zoom range.
8. Keep geometry capture, draft persistence, GPS provenance and plot saving independent of basemap/network availability. Missing tiles must not be mistaken for missing geometry.
9. Do not send farmer identity, plot geometry, or precise field location as metadata to the tile provider.

## PMTiles

PMTiles is a possible later distribution format, but it is not a drop-in replacement for MapLibre offline packs: current MapLibre Native documentation says PMTiles sources do not support offline-pack downloads or ambient caching. Do not switch to PMTiles without a tested local-file/style delivery design.

## Decision

1. Keep the current demo style development-only; do not ship it as the production basemap.
2. Carry OpenFreeMap Liberty as the leading no-account pilot candidate, not as a final production commitment.
3. Do not enable offline pack downloads until all remaining provider compliance gates above are satisfied.
4. Keep the provider/style configurable so the application can move to a self-hosted or contracted provider without changing plot geometry or business records.
5. Treat the first Android build as a native diagnostic build. It can validate MapLibre module initialization, rendering, gestures, and field-boundary workflow; it cannot prove offline basemap support until an authorized pack has been downloaded and reopened in airplane mode.

## References checked on 8 December 2026

- OpenFreeMap quick start and mobile offline limits: https://openfreemap.org/quick_start/
- OpenFreeMap terms, including offline downloads: https://openfreemap.org/tos/
- OSM Foundation tile usage policy: https://operations.osmfoundation.org/policies/tiles/
- MapLibre React Native OfflineManager: https://maplibre.org/maplibre-react-native/docs/modules/offline-manager/
- MapLibre Native Android 13.6.1 FileSource API: https://maplibre.org/maplibre-native/android/api/-map-libre%20-native%20-android/org.maplibre.android.storage/-file-source/index.html
- MapLibre Native Android 13.6.1 HTTP request utility: https://maplibre.org/maplibre-native/android/api/
- OkHttp Dispatcher concurrency controls: https://javadoc.io/static/com.squareup.okhttp3/okhttp/3.12.1/okhttp3/Dispatcher.html
- MapLibre React Native v11 migration: https://maplibre.org/maplibre-react-native/docs/setup/migrations/v11/
- MapLibre Native PMTiles limitations: https://maplibre.org/maplibre-native/android/examples/data/PMTiles/
