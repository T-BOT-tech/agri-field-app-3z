const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION = '11.5.2';
const POLICY_MARKER = '// AGRI_FIELD_MAP_NETWORK_POLICY';
const MODULE_RELATIVE_PATH =
  'android/src/main/java/org/maplibre/reactnative/components/mapview/MLRNMapViewModule.kt';

function applyMapLibreNetworkPolicy(source) {
  if (source.includes(POLICY_MARKER)) return source;

  const mapLibreInitialization =
    'MapLibre.getInstance(reactApplicationContext.applicationContext)';
  if (
    !source.includes('override fun initialize()') ||
    !source.includes(mapLibreInitialization) ||
    !source.includes('import org.maplibre.android.MapLibre')
  ) {
    throw new Error(
      'Could not safely locate the pinned MapLibre 11.5.2 Android module initialization entry point.',
    );
  }

  const imports = [
    'import okhttp3.Dispatcher',
    'import okhttp3.OkHttpClient',
    'import org.maplibre.android.module.http.HttpRequestUtil',
  ].join('\n');
  const packageLine = source.match(/^package [^\n]+/m)?.[0];
  if (!packageLine) {
    throw new Error('Could not safely locate the MapLibre Android module package declaration.');
  }

  let result = source.replace(packageLine, `${packageLine}\n\n${imports}`);
  const networkPolicy = `
            // ${POLICY_MARKER}
            // Install the shared MapLibre HTTP client after SDK initialization and before map views are created.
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

  result = result.replace(
    mapLibreInitialization,
    `${mapLibreInitialization}\n${networkPolicy}`,
  );
  return result;
}

module.exports = function withMapLibreNetworkPolicy(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const packageJsonPath = require.resolve(
        '@maplibre/maplibre-react-native/package.json',
        { paths: [projectRoot] },
      );
      const packageRoot = path.dirname(packageJsonPath);
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf8'));
      if (packageJson.version !== SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION) {
        throw new Error(
          `Agri Field map network policy supports @maplibre/maplibre-react-native ${SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION}; found ${packageJson.version}. Review the native API before upgrading.`,
        );
      }

      const modulePath = path.join(packageRoot, MODULE_RELATIVE_PATH);
      const source = await fs.readFile(modulePath, 'utf8');
      const updated = applyMapLibreNetworkPolicy(source);
      if (updated !== source) await fs.writeFile(modulePath, updated);
      return config;
    },
  ]);
};

module.exports.applyMapLibreNetworkPolicy = applyMapLibreNetworkPolicy;
