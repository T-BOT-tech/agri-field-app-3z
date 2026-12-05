// src/utils/compression.js
// Native-compatible image compression for Expo (iOS/Android/Web).
// Iteratively downsizes + re-encodes until the JPEG is under the target
// byte budget (~150KB), then returns both the local file uri and a base64
// payload so callers can persist whichever they need.
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

const TARGET_BYTES = 150 * 1024; // ~150KB
const MIN_WIDTH = 480; // don't shrink below this to keep photos legible
const MAX_ATTEMPTS = 6;

async function getByteSize(uri) {
  try {
    const info = await FileSystem.getInfoAsync(uri, { size: true });
    return info.exists ? info.size ?? 0 : 0;
  } catch {
    return 0;
  }
}

/**
 * Compress an image to roughly TARGET_BYTES.
 * @param {string} uri - Local file uri from ImagePicker/Camera.
 * @param {object} [opts]
 * @param {number} [opts.maxWidth=1280] - Starting max width in pixels.
 * @param {boolean} [opts.includeBase64=true] - Return a base64 payload.
 * @returns {Promise<{ uri: string, base64: string|null, sizeKB: number, width: number }>}
 */
export async function compressImage(uri, opts = {}) {
  const { maxWidth = 1280, includeBase64 = true } = opts;

  let width = maxWidth;
  let quality = 0.6;
  let result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width } }],
    { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
  );
  let size = await getByteSize(result.uri);

  // Progressively reduce quality, then dimensions, until under budget.
  let attempts = 0;
  while (size > TARGET_BYTES && attempts < MAX_ATTEMPTS) {
    if (quality > 0.3) {
      quality = Math.max(0.3, quality - 0.15);
    } else if (width > MIN_WIDTH) {
      width = Math.max(MIN_WIDTH, Math.round(width * 0.75));
    } else {
      break; // can't get smaller without destroying quality
    }

    result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width } }],
      { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
    );
    size = await getByteSize(result.uri);
    attempts += 1;
  }

  let base64 = null;
  if (includeBase64) {
    base64 = await FileSystem.readAsStringAsync(result.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    // Prefix so it can be dropped straight into an <Image> source if needed.
    base64 = `data:image/jpeg;base64,${base64}`;
  }

  return {
    uri: result.uri,
    base64,
    sizeKB: Math.round(size / 1024),
    width: result.width,
  };
}
