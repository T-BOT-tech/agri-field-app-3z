const { withDangerousMod, withMainApplication } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION = '11.5.2';
const POLICY_MARKER = '// AGRI_FIELD_MAP_NETWORK_POLICY';

function applyMapLibreApplicationInitialization(source) {
  if (source.includes(POLICY_MARKER)) return source;

  const packageLine = source.match(/^package [^\n]+/m)?.[0];
  const onCreate = 'override fun onCreate() {';
  if (!packageLine || !source.includes(onCreate)) {
    throw new Error('Could not safely locate the generated Kotlin MainApplication onCreate method.');
  }

  const imports = [
    'import okhttp3.Dispatcher',
    'import okhttp3.OkHttpClient',
    'import org.maplibre.android.MapLibre',
    'import org.maplibre.android.WellKnownTileServer',
    'import org.maplibre.android.module.http.HttpRequestUtil',
  ].join('\n');

  let result = source.replace(packageLine, `${packageLine}\n\n${imports}`);
  const initialization = `
    // ${POLICY_MARKER}
    // Initialize MapLibre before React Native constructs MLRNPackage or any MapView.
    MapLibre.getInstance(this, null, WellKnownTileServer.MapLibre)
    val mapDispatcher = Dispatcher().apply {
      maxRequests = 4
      maxRequestsPerHost = 4
    }
    val mapHttpClient = OkHttpClient.Builder()
      .dispatcher(mapDispatcher)
      .addInterceptor { chain ->
        val request = chain.request().newBuilder()
          .header("User-Agent", "AgriField/1.0 (Android)")
          .build()
        chain.proceed(request)
      }
      .build()
    HttpRequestUtil.setOkHttpClient(mapHttpClient)
`;

  const superOnCreate = 'super.onCreate()';
  const onCreateIndex = result.indexOf(onCreate);
  const superIndex = result.indexOf(superOnCreate, onCreateIndex);
  if (superIndex < 0) {
    throw new Error('Could not safely locate super.onCreate() in generated Kotlin MainApplication.');
  }
  const insertAt = superIndex + superOnCreate.length;
  result = result.slice(0, insertAt) + initialization + result.slice(insertAt);
  return result;
}

module.exports = function withMapLibreNetworkPolicy(config) {
  // Validate the pinned native package without triggering its HTTP classes
  // from MLRNPackage's constructor (which runs before MapLibre initialization).
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const packageJsonPath = require.resolve(
        '@maplibre/maplibre-react-native/package.json',
        { paths: [projectRoot] },
      );
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf8'));
      if (packageJson.version !== SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION) {
        throw new Error(
          `Agri Field map network policy supports @maplibre/maplibre-react-native ${SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION}; found ${packageJson.version}. Review the native API before upgrading.`,
        );
      }
      return config;
    },
  ]);

  return withMainApplication(config, (config) => {
    config.modResults.contents = applyMapLibreApplicationInitialization(
      config.modResults.contents,
    );
    return config;
  });
};

module.exports.applyMapLibreApplicationInitialization = applyMapLibreApplicationInitialization;
