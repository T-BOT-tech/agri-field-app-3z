const SHA256_RE = /^[a-f0-9]{64}$/i;

export async function persistEvidenceFile({ sourceUri, contentHash, contentLength, fileSystem }) {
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
  // of the camera/cache URI returned by ImagePicker.
  const destinationUri = `${directory}evidence-${contentHash.toLowerCase()}.bin`;
  const existing = await fs.getInfoAsync(destinationUri, { size: true });
  if (existing.exists) {
    if (existing.size === contentLength) return destinationUri;
    await fs.deleteAsync(destinationUri, { idempotent: true });
  }

  await fs.copyAsync({ from: sourceUri, to: destinationUri });
  const copied = await fs.getInfoAsync(destinationUri, { size: true });
  if (!copied.exists || copied.size !== contentLength) {
    await fs.deleteAsync(destinationUri, { idempotent: true }).catch(() => {});
    throw new Error('evidence_persistent_copy_size_mismatch');
  }
  return destinationUri;
}
