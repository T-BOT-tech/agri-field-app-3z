import { describe, expect, it, vi } from 'vitest';

// This unit only exercises durable queue recovery. Do not load native
// SecureStore/AsyncStorage modules through field-workflow's session dependency.
vi.mock('./session', () => ({
  getAuthToken: vi.fn(async () => null),
  getProjectId: vi.fn(async () => null),
  getDeviceId: vi.fn(async () => 'device-test'),
}));

import { recoverInterruptedEvidenceQueue } from './field-workflow';

function makeDb(rows) {
  return {
    query(table) {
      if (table !== 'evidence_queue') throw new Error(`unexpected_table_${table}`);
      return {
        async find(filter) {
          return rows.filter((row) => Object.entries(filter).every(([key, value]) => row[key] === value));
        },
        async update(key, patch) {
          const row = rows.find((item) => item.evidence_id === key.evidence_id);
          if (!row) throw new Error('row_not_found');
          Object.assign(row, patch);
        },
      };
    },
  };
}

describe('recoverInterruptedEvidenceQueue', () => {
  it('moves durable UPLOADING rows back to PENDING after restart', async () => {
    const rows = [
      { evidence_id: 'ev_aaa', status: 'UPLOADING', retry_count: 0, last_error: null },
      { evidence_id: 'ev_bbb', status: 'UPLOADED', retry_count: 0, last_error: null },
      { evidence_id: 'ev_ccc', status: 'PENDING', retry_count: 2, last_error: 'network' },
    ];
    const recovered = await recoverInterruptedEvidenceQueue(makeDb(rows));

    expect(recovered).toBe(1);
    expect(rows[0].status).toBe('PENDING');
    expect(rows[0].last_error).toBe('recovered_after_restart');
    expect(rows[1].status).toBe('UPLOADED');
    expect(rows[2].status).toBe('PENDING');
    expect(rows[2].retry_count).toBe(2);
  });

  it('is safe to run repeatedly once interrupted rows are recovered', async () => {
    const rows = [{ evidence_id: 'ev_same', status: 'UPLOADING', retry_count: 1, last_error: null }];
    const db = makeDb(rows);

    expect(await recoverInterruptedEvidenceQueue(db)).toBe(1);
    expect(await recoverInterruptedEvidenceQueue(db)).toBe(0);
    expect(rows[0].status).toBe('PENDING');
    expect(rows[0].retry_count).toBe(1);
  });
});
