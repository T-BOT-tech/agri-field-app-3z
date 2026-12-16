import { describe, expect, it, vi } from 'vitest';
import { persistEvidenceFile } from './evidence-file-storage';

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
    const uri = await persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs });
    expect(uri).toBe(`file:///app/documents/evidence/evidence-${hash}.bin`);
    expect(files.get(uri)).toEqual({ size: 123 });
    expect(fs.copyAsync).toHaveBeenCalledOnce();
  });

  it('reuses an existing content-addressed copy with matching size', async () => {
    const uri = `file:///app/documents/evidence/evidence-${hash}.bin`;
    const { fs } = fakeFileSystem({ [uri]: { size: 123 } });
    await expect(persistEvidenceFile({ sourceUri: 'file:///cache/camera.jpg', contentHash: hash, contentLength: 123, fileSystem: fs })).resolves.toBe(uri);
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
});
