import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ calls: [], activityRows: [], schemaVersion: 1, db: null }));
vi.mock('./database', () => ({
  db: {
    initialize: vi.fn(async () => {}),
    _run: vi.fn(async operation => operation(state.db)),
  },
}));
vi.mock('./session', () => ({
  getAuthToken: vi.fn(async () => 'token'),
  getProjectId: vi.fn(async () => 'project-1'),
  getDeviceId: vi.fn(async () => 'device-1'),
}));
vi.mock('./api-config', () => ({ getApiBaseUrl: () => 'https://worker.example' }));

import { createWorkSubmission, listLocalWorkReferences, listWorkTeamMembers, recordWorkActivity } from './work-operations-store';

describe('offline Work operations store', () => {
  beforeEach(() => {
    state.calls = [];
    state.activityRows = [];
    state.referenceQueries = [];
    const database = {
      execAsync: vi.fn(async sql => state.calls.push({ kind: 'exec', sql })),
      getFirstAsync: vi.fn(async sql => sql.includes('work_local_schema') ? { version: state.schemaVersion } : null),
      getAllAsync: vi.fn(async (sql, ...params) => { state.referenceQueries.push({ sql, params }); return sql.includes('work_activities_local') ? state.activityRows : []; }),
      runAsync: vi.fn(async (sql, ...params) => { state.calls.push({ kind: 'run', sql, params }); return { changes: 1 }; }),
      withExclusiveTransactionAsync: vi.fn(async callback => callback(database)),
    };
    state.db = database;
  });


  it('loads the active project assignee directory through the scoped Work API', async () => {
    const fetchMock = vi.fn(async (url, options) => ({
      ok: true,
      json: async () => ({ data: [{ user_id: 'agent-1', name: 'Aster Bekele', role: 'FIELD_AGENT' }] }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      await expect(listWorkTeamMembers()).resolves.toEqual([
        { user_id: 'agent-1', name: 'Aster Bekele', role: 'FIELD_AGENT' },
      ]);
      expect(fetchMock).toHaveBeenCalledWith('https://worker.example/api/v1/work/team-members', expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer token', 'X-Project-ID': 'project-1' }),
      }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('limits farm and plot selectors to the selected farmer current relationships', async () => {
    const result = await listLocalWorkReferences({ farmerId: 'farmer-7' });
    expect(result).toMatchObject({ farmers: [], farms: [], plots: [], surveys: [], evidence: [] });
    const farmQuery = state.referenceQueries.find(query => query.sql.includes('FROM farms f'));
    expect(farmQuery.sql).toContain('INNER JOIN farmer_farms ff');
    expect(farmQuery.sql).toContain('ff.valid_to IS NULL');
    expect(farmQuery.params).toEqual(['farmer-7']);
    const plotQuery = state.referenceQueries.find(query => query.sql.includes('FROM plots p'));
    expect(plotQuery.sql).toContain('LEFT JOIN farm_plots fp');
    expect(plotQuery.sql).toContain('fp.valid_to IS NULL');
    expect(plotQuery.sql).toContain('LEFT JOIN farmer_farms ff');
    expect(plotQuery.sql).toContain('ff.valid_to IS NULL');
    expect(plotQuery.sql).toContain('(p.farmer_id=? OR ff.farm_id IS NOT NULL)');
    expect(plotQuery.params).toEqual(['farmer-7', 'farmer-7']);
    const surveyQuery = state.referenceQueries.find(query => query.sql.includes('FROM surveys'));
    expect(surveyQuery.params).toEqual(['farmer-7']);
  });

  it('persists a field activity and its idempotent outbox operation in one SQLite transaction', async () => {
    const result = await recordWorkActivity('assignment-1', {
      activity_type: 'OBSERVATION', title: 'Checked coffee leaf condition', notes: 'Minor rust observed',
    });
    expect(result.sync_status).toBe('PENDING');
    expect(result.assignment_id).toBe('assignment-1');
    expect(state.db.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter(call => call.kind === 'run' && /INSERT INTO work_(activities_local|outbox)/i.test(call.sql));
    expect(writes).toHaveLength(2);
    expect(writes[0].sql).toContain('INSERT INTO work_activities_local');
    expect(writes[1].sql).toContain("INSERT INTO work_outbox");
    expect(writes[1].params).toContain(result.idempotency_key);
  });

  it('refuses a submission without a locally recorded activity', async () => {
    await expect(createWorkSubmission('assignment-2')).rejects.toThrow('work_submission_requires_activity');
    expect(state.calls.filter(call => call.kind === 'run' && /INSERT INTO work_(submissions_local|outbox)/i.test(call.sql))).toHaveLength(0);
  });

  it('snapshots recorded activities and atomically queues a submission', async () => {
    state.activityRows = [{
      payload_json: JSON.stringify({ activity_id: 'activity-1', title: 'Field visit', evidence_ids: ['evidence-1'] }),
    }];
    const result = await createWorkSubmission('assignment-3', { summary: 'Visit completed' });
    expect(result.assignment_id).toBe('assignment-3');
    expect(result.activity_snapshot).toHaveLength(1);
    expect(result.evidence_ids).toEqual(['evidence-1']);
    const writes = state.calls.filter(call => call.kind === 'run' && /INSERT INTO work_(submissions_local|outbox)/i.test(call.sql));
    expect(writes).toHaveLength(2);
    expect(writes[0].sql).toContain('INSERT INTO work_submissions_local');
    expect(writes[1].sql).toContain("INSERT INTO work_outbox");
  });
});
