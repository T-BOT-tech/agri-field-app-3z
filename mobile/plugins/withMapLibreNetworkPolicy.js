const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION = '11.5.2';
const POLICY_MARKER = '// AGRI_FIELD_MAP_NETWORK_POLICY';

function applyMapLibreNetworkPolicy(source, packageVersion) {
  if (packageVersion !== SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION) {
    throw new Error(
      `Agri Field map network policy supports @maplibre/maplibre-react-native ${SUPPORTED_MAPLIBRE_REACT_NATIVE_VERSION}; found ${packageVersion}. Review the native API before upgrading.`,
    );
  }

  if (source.includes(POLICY_MARKER)) return source;

  const packageDeclaration = 'package org.maplibre.reactnative';
  const classDeclaration = 'class MLRNPackage : BaseReactPackage() {';
  if (!source.includes(packageDeclaration) || !source.includes(classDeclaration)) {
    throw new Error('Could not safely locate the pinned MapLibre Android package entry point.');
  }

  const imports = [
    'import okhttp3.Dispatcher',
    'import okhttp3.OkHttpClient',
    'import org.maplibre.android.module.http.HttpRequestUtil',
  ].join('\n');

  let result = source.replace(packageDeclaration, `${packageDeclaration}\n\n${imports}`);
  const initialization = `
    init {
        ${POLICY_MARKER}
        // Bound all MapLibre resource requests, not only requests for one hostname.
        // This is intentionally conservative for the provider's offline-download policy.
        val dispatcher = Dispatcher().apply {
            maxRequests = 4
            maxRequestsPerHost = 4
        }
        val client = OkHttpClient.Builder()
            .dispatcher(dispatcher)
            .addInterceptor { chain ->
                val request = chain.request().newBuilder()
                    .header("User-Agent", "AgriField/1.0 (Android)")
                    .build()
                chain.proceed(request)
            }
            .build()
        HttpRequestUtil.setOkHttpClient(client)
    }
`;

  result = result.replace(classDeclaration, `${classDeclaration}${initialization}`);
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
      const sourcePath = path.join(
        packageRoot,
        'android/src/main/java/org/maplibre/reactnative/MLRNPackage.kt',
      );
      const source = await fs.readFile(sourcePath, 'utf8');
      const updated = applyMapLibreNetworkPolicy(source, packageJson.version);
      if (updated !== source) await fs.writeFile(sourcePath, updated);
      return config;
    },
  ]);
};

module.exports.applyMapLibreNetworkPolicy = applyMapLibreNetworkPolicy;
