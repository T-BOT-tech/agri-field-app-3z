import { describe, expect, it, vi } from 'vitest';
import { persistEvidenceFile, removePersistedEvidenceFile } from './evidence-file-storage';

function fakeFileSystem(initial = {}) {
  const files = new Map(Object.entries(initial));
  const fs = {
    documentDirectory: 'file:///app/documents/',
    getInfoAsync: vi.fn(async (uri) => {
      if (uri.endsWith('/evidence/')) return { exists: files.has(uri) };
      const file = files.get(uri);
      return file ? { exists: true, size: file.size } : { exists: false };
    }),
    makeDirectoryAsync: vi.fn(async (uri) => files.set(uri, { directory: true })),
    copyAsync: vi.fn(async ({ from, to }) => files.set(to, { size: files.get(from).size })),
    deleteAsync: vi.fn(async (uri) => files.delete(uri)),
  };
  return { fs, files };
}

const hash = 'a'.repeat(64);

describe('persistEvidenceFile', () => {
  it('copies camera cache media into app-owned documents storage', async () => {
    const { fs, files } = fakeFileSystem({ 'file:///cache/camera.jpg': { size: 123 } });
    const hashFile = vi.fn(async () => hash);
    const uri = await persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs, hashFile });
    expect(hashFile).toHaveBeenCalledWith(uri, fs);
    expect(uri).toBe(`file:///app/documents/evidence/evidence-${hash}.bin`);
    expect(files.get(uri)).toEqual({ size: 123 });
    expect(fs.copyAsync).toHaveBeenCalledOnce();
  });

  it('reuses an existing content-addressed copy with matching size', async () => {
    const uri = `file:///app/documents/evidence/evidence-${hash}.bin`;
    const { fs } = fakeFileSystem({ [uri]: { size: 123 } });
    const hashFile = vi.fn(async () => hash);
    await expect(persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs, hashFile })).resolves.toBe(uri);
    expect(hashFile).toHaveBeenCalledWith(uri, fs);
    expect(fs.copyAsync).not.toHaveBeenCalled();
  });

  it('rejects and removes a partial copy when the copied size differs', async () => {
    const { fs, files } = fakeFileSystem({ 'file:///cache/camera.jpg': { size: 123 } });
    fs.copyAsync.mockImplementationOnce(async ({ to }) => files.set(to, { size: 99 }));
    await expect(persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs })).rejects.toThrow('evidence_persistent_copy_size_mismatch');
    expect(files.has(`file:///app/documents/evidence/evidence-${hash}.bin`)).toBe(false);
  });

  it('rejects invalid hashes and lengths before touching storage', async () => {
    const { fs } = fakeFileSystem();
    await expect(persistEvidenceFile({ sourceUri: 'file:///cache/a.jpg', contentHash: 'bad', contentLength: 2, fileSystem: fs })).rejects.toThrow('evidence_file_persistence_input_invalid');
    expect(fs.getInfoAsync).not.toHaveBeenCalled();
  });
  it('replaces an existing same-size file when its bytes do not match the content hash', async () => {
    const uri = `file:///app/documents/evidence/evidence-${hash}.bin`;
    const { fs, files } = fakeFileSystem({
      'file:///cache/camera.jpg': { size: 123 },
      [uri]: { size: 123, corrupted: true },
    });
    const hashFile = vi.fn().mockResolvedValueOnce('b'.repeat(64)).mockResolvedValueOnce(hash);
    await expect(persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs, hashFile })).resolves.toBe(uri);
    expect(fs.deleteAsync).toHaveBeenCalledWith(uri, { idempotent: true });
    expect(fs.copyAsync).toHaveBeenCalledOnce();
    expect(hashFile).toHaveBeenCalledTimes(2);
    expect(files.get(uri)).toEqual({ size: 123 });
  });

  it('deletes a copied file whose bytes fail the expected content hash', async () => {
    const { fs, files } = fakeFileSystem({ 'file:///cache/camera.jpg': { size: 123 } });
    const hashFile = vi.fn(async () => 'b'.repeat(64));
    await expect(persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs, hashFile })).rejects.toThrow('evidence_persistent_copy_hash_mismatch');
    expect(files.has(`file:///app/documents/evidence/evidence-${hash}.bin`)).toBe(false);
  });

});


describe('removePersistedEvidenceFile', () => {
  it('deletes only a content-addressed file inside the app evidence directory', async () => {
    const uri = `file:///app/documents/evidence/evidence-${hash}.bin`;
    const { fs, files } = fakeFileSystem({ [uri]: { size: 123 } });
    await expect(removePersistedEvidenceFile(uri, hash, fs)).resolves.toBe(true);
    expect(files.has(uri)).toBe(false);
    expect(fs.deleteAsync).toHaveBeenCalledWith(uri, { idempotent: true });
  });

  it('refuses to delete picker cache files or arbitrary paths', async () => {
    const { fs, files } = fakeFileSystem({ 'file:///cache/camera.jpg': { size: 123 } });
    await expect(removePersistedEvidenceFile('file:///cache/camera.jpg', hash, fs)).resolves.toBe(false);
    await expect(removePersistedEvidenceFile('file:///app/documents/evidence/other-file.bin', hash, fs)).resolves.toBe(false);
    expect(files.has('file:///cache/camera.jpg')).toBe(true);
    expect(fs.deleteAsync).not.toHaveBeenCalled();
  });

  it('refuses to delete a valid app-owned file when the queued content hash differs', async () => {
    const uri = `file:///app/documents/evidence/evidence-${hash}.bin`;
    const { fs, files } = fakeFileSystem({ [uri]: { size: 123 } });
    await expect(removePersistedEvidenceFile(uri, 'b'.repeat(64), fs)).resolves.toBe(false);
    expect(files.has(uri)).toBe(true);
    expect(fs.deleteAsync).not.toHaveBeenCalled();
  });

});
