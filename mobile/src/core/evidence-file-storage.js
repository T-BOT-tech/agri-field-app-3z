import { sha256Bytes } from '@agri-field/shared';

const SHA256_RE = /^[a-f0-9]{64}$/i;

async function hashStoredFile(uri, fs) {
  const encoded = await fs.readAsStringAsync(uri, { encoding: fs.EncodingType.Base64 });
  const binary = globalThis.atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return sha256Bytes(bytes);
}

export async function persistEvidenceFile({ sourceUri, contentHash, contentLength, fileSystem, hashFile = hashStoredFile }) {
  if (!sourceUri || typeof sourceUri !== 'string' ||
      typeof contentHash !== 'string' || !SHA256_RE.test(contentHash) ||
      !Number.isSafeInteger(contentLength) || contentLength < 1) {
    throw new Error('evidence_file_persistence_input_invalid');
  }

  const fs = fileSystem || await import('expo-file-system/legacy');
  if (!fs.documentDirectory) throw new Error('evidence_document_directory_unavailable');

  const directory = `${fs.documentDirectory.replace(/\/$/, '')}/evidence/`;
  const directoryInfo = await fs.getInfoAsync(directory);
  if (!directoryInfo.exists) {
    await fs.makeDirectoryAsync(directory, { intermediates: true });
  }

  // Content-addressed, app-owned storage makes queue references independent
  // of the camera/cache URI returned by ImagePicker. Verify bytes, not just
  // file size, before reusing an existing object.
  const expectedHash = contentHash.toLowerCase();
  const destinationUri = `${directory}evidence-${expectedHash}.bin`;
  const existing = await fs.getInfoAsync(destinationUri, { size: true });
  if (existing.exists) {
    if (existing.size === contentLength && String(await hashFile(destinationUri, fs)).toLowerCase() === expectedHash) {
      return destinationUri;
    }
    await fs.deleteAsync(destinationUri, { idempotent: true });
  }

  await fs.copyAsync({ from: sourceUri, to: destinationUri });
  const copied = await fs.getInfoAsync(destinationUri, { size: true });
  if (!copied.exists || copied.size !== contentLength) {
    await fs.deleteAsync(destinationUri, { idempotent: true }).catch(() => {});
    throw new Error('evidence_persistent_copy_size_mismatch');
  }
  const copiedHash = String(await hashFile(destinationUri, fs)).toLowerCase();
  if (copiedHash !== expectedHash) {
    await fs.deleteAsync(destinationUri, { idempotent: true }).catch(() => {});
    throw new Error('evidence_persistent_copy_hash_mismatch');
  }
  return destinationUri;
}


/**
 * Remove only a content-addressed file inside this app's evidence directory.
 * Arbitrary picker/cache URIs are never eligible for deletion.
 */
export async function removePersistedEvidenceFile(uri, expectedHash, fileSystem) {
  if (typeof uri !== 'string' || !uri || typeof expectedHash !== 'string' || !SHA256_RE.test(expectedHash)) return false;
  const fs = fileSystem || await import('expo-file-system/legacy');
  if (!fs.documentDirectory) return false;
  const directory = `${fs.documentDirectory.replace(/\/$/, '')}/evidence/`;
  if (!uri.startsWith(directory)) return false;
  const fileName = uri.slice(directory.length);
  if (fileName !== `evidence-${expectedHash.toLowerCase()}.bin`) return false;
  const info = await fs.getInfoAsync(uri);
  if (!info.exists) return false;
  await fs.deleteAsync(uri, { idempotent: true });
  return true;
}
