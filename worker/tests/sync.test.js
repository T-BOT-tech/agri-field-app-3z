import { describe, expect, it } from 'vitest';
import { handleSyncIngest, syncReferencesBelongToProject } from '../index.js';
import { generateMerkleProof, generateSurveyProofV2 } from '@agri-field/shared';

const context = {
  userId: 'user-1',
  organizationId: 'org-1',
  role: 'FIELD_AGENT',
  claims: { sub: 'user-1' },
};

function request(payload, key = 'event-1', entityType = 'FARMER') {
  return new Request('https://example.test/api/sync/ingest', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Entity-Type': entityType,
      'X-Project-ID': 'project-1',
      'Idempotency-Key': key,
    },
    body: JSON.stringify(payload),
  });
}

function mockDb({ replay = null, existing = null, schemaLatest = null, schemaLatestAfterRace = null, latestAfterRace = null, farmerReference = { farmer_id: 'farmer-1' }, farmReference = null, plotReference = { plot_id: 'plot-1' }, farmPlotReference = null, cycleReference = null, memberRole = 'FIELD_AGENT', surveySchema = null } = {}) {
  const calls = [];
  let farmerReads = 0;
  let schemaReads = 0;
  const db = {
    calls,
    prepare(query) {
      calls.push(query);
      return {
        bind(...args) {
          calls.push({ query, args });
          return {
            async first() {
              if (query.includes('FROM projects')) return { id: 'project-1', organization_id: 'org-1', status: 'ACTIVE' };
              if (query.includes('FROM project_members')) return { role: memberRole, status: 'ACTIVE' };
              if (query.includes('SELECT * FROM survey_schemas')) {
                schemaReads += 1;
                return schemaReads > 1 && schemaLatestAfterRace ? schemaLatestAfterRace : schemaLatest;
              }
              if (query.includes('FROM survey_schemas')) return surveySchema;
              if (query.includes('FROM sync_events')) return replay;
              if (query.includes('SELECT farmer_id FROM farmers')) return farmerReference;
              if (query.includes('FROM farm_plots')) return farmPlotReference;
              if (query.includes('FROM farms')) return farmReference;
              if (query.includes('SELECT * FROM crop_cycles')) return existing;
              if (query.includes('FROM crop_cycles')) return cycleReference;
              if (query.includes('SELECT plot_id FROM plots')) return plotReference;
              if (query.includes('FROM plots')) return existing;
              if (query.includes('FROM farmers')) {
                farmerReads += 1;
                return farmerReads > 1 && latestAfterRace ? latestAfterRace : existing;
              }
              return null;
            },
            async run() { return { success: true }; },
            async all() { return { results: [] }; },
          };
        },
      };
    },
    async batch(statements) {
      calls.push({ batch: statements.length });
      return statements.map(() => ({ success: true, meta: { changes: 1 } }));
    },
  };
  return db;
}

describe('handleSyncIngest', () => {
  it('applies a farm record with server-owned tenant and actor fields', async () => {
    const db = mockDb();
    const response = await handleSyncIngest(request({ farm_id: 'farm-sync-1', farm_name: 'Coffee holding', country_code: 'ET', version: 1 }, 'event-farm-sync', 'FARM'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
    const insert = db.calls.find(call => typeof call === 'object' && call.query?.includes('INSERT INTO farms'));
    expect(insert).toBeTruthy();
    expect(insert.query).toContain('organization_id');
    expect(insert.query).toContain('project_id');
    expect(insert.args).toContain('org-1');
    expect(insert.args).toContain('project-1');
  });

  it('applies a farmer-farm relationship only when both records are in the same project', async () => {
    const db = mockDb({ farmReference: { farm_id: 'farm-1' }, farmerReference: { farmer_id: 'farmer-1' } });
    const response = await handleSyncIngest(request({ relationship_id: 'rel-1', farmer_id: 'farmer-1', farm_id: 'farm-1', relationship_type: 'OPERATOR_MANAGER', version: 1 }, 'event-farmer-farm', 'FARMER_FARM'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO farmer_farms'))).toBe(true);
  });

  it('rejects a farmer-farm relationship when its farm is not in the active project', async () => {
    const db = mockDb({ farmReference: null, farmerReference: { farmer_id: 'farmer-1' } });
    const response = await handleSyncIngest(request({ relationship_id: 'rel-foreign', farmer_id: 'farmer-1', farm_id: 'farm-other', relationship_type: 'OPERATOR_MANAGER', version: 1 }, 'event-farmer-farm-foreign', 'FARMER_FARM'), { DB: db }, context);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'farm_not_found' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('applies a farm-plot association only when its farm and plot belong to the active project', async () => {
    const db = mockDb({ farmReference: { farm_id: 'farm-1' }, plotReference: { plot_id: 'plot-1' } });
    const response = await handleSyncIngest(request({ farm_plot_id: 'farm-plot-1', farm_id: 'farm-1', plot_id: 'plot-1', valid_from: '2026-01-01', version: 1 }, 'event-farm-plot', 'FARM_PLOT'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO farm_plots'))).toBe(true);
  });

  it('applies a crop cycle only after its farm exists in the active project', async () => {
    const db = mockDb({ farmReference: { farm_id: 'farm-1' } });
    const response = await handleSyncIngest(request({ cycle_id: 'cycle-sync-1', farm_id: 'farm-1', crop_name: 'Coffee', status: 'PLANNED', planting_date: '2026-03-01', expected_harvest_date: '2026-11-01', version: 1 }, 'event-crop-cycle', 'CROP_CYCLE'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO crop_cycles'))).toBe(true);
  });

  it('applies a production record only when its farm exists in the active project', async () => {
    const db = mockDb({ farmReference: { farm_id: 'farm-1' } });
    const response = await handleSyncIngest(request({ production_id: 'production-sync-1', farm_id: 'farm-1', record_type: 'ACTUAL', product_name: 'Coffee cherry', quantity: 250, unit: 'kg', period_start: '2026-10-01', period_end: '2026-10-31', recorded_at: '2026-11-01T10:00:00.000Z', version: 1 }, 'event-production-record', 'PRODUCTION_RECORD'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO production_records'))).toBe(true);
  });

  it('rejects a crop cycle when its farm belongs to another project', async () => {
    const db = mockDb({ farmReference: null });
    const response = await handleSyncIngest(request({ cycle_id: 'cycle-foreign', farm_id: 'farm-other', crop_name: 'Coffee', status: 'PLANNED', version: 1 }, 'event-crop-cycle-foreign', 'CROP_CYCLE'), { DB: db }, context);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'farm_not_found' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects client-selected initial entity versions before persistence', async () => {
    const payload = { farmer_id: 'farmer-versioned', first_name: 'A', last_name: 'B', village_name: 'Village', version: 99 };
    const db = mockDb();
    const response = await handleSyncIngest(request(payload, 'event-initial-version', 'FARMER'), { DB: db }, context);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'invalid_initial_entity_version' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects malformed client entity versions before persistence', async () => {
    const payload = { farmer_id: 'farmer-invalid-version', first_name: 'A', last_name: 'B', village_name: 'Village', version: 0 };
    const db = mockDb();
    const response = await handleSyncIngest(request(payload, 'event-invalid-version', 'FARMER'), { DB: db }, context);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'invalid_entity_version' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('requires an idempotency key', async () => {
    const req = new Request('https://example.test/api/sync/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Entity-Type': 'FARMER', 'X-Project-ID': 'project-1' },
      body: JSON.stringify({ farmer_id: 'farmer-1' }),
    });
    const response = await handleSyncIngest(req, { DB: mockDb() }, context);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ reason: 'missing_idempotency_key' });
  });

  const surveySchema = {
    schema_id: 'schema-1',
    schema_json: JSON.stringify({ fields: [
      { id: 'estimated_yield_kg', type: 'number', required: true, min: 0 },
      { id: 'pest_infestation_level', type: 'select', required: true, options: ['None', 'Low', 'Medium', 'High'] },
    ] }),
  };

  const surveyPayload = () => ({
    survey_id: 'survey-1',
    plot_id: null,
    farmer_id: 'farmer-1',
    agent_id: 'user-1',
    schema_id: 'schema-1',
    schema_version: 1,
    estimated_yield_kg: 12,
    actual_harvest_kg: null,
    pest_infestation_level: 'Low',
    survey_duration_seconds: 90,
    form_data_json: JSON.stringify({ estimated_yield_kg: 12, pest_infestation_level: 'Low' }),
    confidence_rating: 'HIGH',
    photo_manifest_json: null,
    gps_latitude: 9.01,
    gps_longitude: 38.75,
    gps_accuracy_meters: 8,
    version: 1,
    created_at: '2026-12-01T10:00:00.000Z',
  });

  it('accepts a valid v2 survey proof and applies the survey sync event', async () => {
    const payload = surveyPayload();
    payload.merkle_proof_hash = await generateSurveyProofV2(payload);
    const db = mockDb({ surveySchema });
    const response = await handleSyncIngest(request(payload, 'event-survey-v2', 'SURVEY'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO surveys'))).toBe(true);
  });

  it('rejects v2 survey tampering in any proof-bound field before persistence', async () => {
    const payload = surveyPayload();
    payload.merkle_proof_hash = await generateSurveyProofV2(payload);
    payload.schema_version = 2;
    const db = mockDb({ surveySchema });
    const response = await handleSyncIngest(request(payload, 'event-survey-v2-tampered', 'SURVEY'), { DB: db }, context);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'tampered_data', proof_version: 2 });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects schema-invalid survey answers even when the proof is valid', async () => {
    const payload = surveyPayload();
    payload.form_data_json = JSON.stringify({ estimated_yield_kg: 12 });
    payload.merkle_proof_hash = await generateSurveyProofV2(payload);
    const db = mockDb({ surveySchema });
    const response = await handleSyncIngest(request(payload, 'event-survey-schema-invalid', 'SURVEY'), { DB: db }, context);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      status: 'REJECTED', reason: 'required_survey_answer_missing', field: 'pest_infestation_level',
    });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects survey projection fields that disagree with schema answers', async () => {
    const payload = surveyPayload();
    payload.estimated_yield_kg = 99;
    payload.merkle_proof_hash = await generateSurveyProofV2(payload);
    const db = mockDb({ surveySchema });
    const response = await handleSyncIngest(request(payload, 'event-survey-projection-mismatch', 'SURVEY'), { DB: db }, context);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      status: 'REJECTED', reason: 'survey_answer_projection_mismatch', field: 'estimated_yield_kg',
    });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('continues to accept a valid legacy v1 survey proof for offline compatibility', async () => {
    const payload = surveyPayload();
    payload.merkle_proof_hash = await generateMerkleProof({
      plot_id: payload.plot_id,
      farmer_id: payload.farmer_id,
      estimated_yield_kg: payload.estimated_yield_kg,
      form_data_json: payload.form_data_json,
      created_at: payload.created_at,
    });
    const db = mockDb({ surveySchema });
    const response = await handleSyncIngest(request(payload, 'event-survey-v1', 'SURVEY'), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
  });

  it('returns the original result without reapplying a duplicate event', async () => {
    const db = mockDb({ replay: { sync_event_id: 'event-original', status: 'APPLIED', client_version: '2', error_json: null, entity_type: 'FARMER', entity_id: 'farmer-1', payload_json: '{"farmer_id":"farmer-1","version":2}' } });
    const response = await handleSyncIngest(request({ farmer_id: 'farmer-1', version: 2 }), { DB: db }, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'SUCCESS', event_id: 'event-original', version: 2 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('FROM sync_events') && call.query.includes('organization_id = ? AND project_id = ? AND idempotency_key = ?') && call.args.join('|') === 'org-1|project-1|event-1')).toBe(true);
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects reuse of an idempotency key for a different payload', async () => {
    const db = mockDb({ replay: {
      sync_event_id: 'event-original',
      status: 'APPLIED',
      client_version: '2',
      error_json: null,
      entity_type: 'FARMER',
      entity_id: 'farmer-1',
      payload_json: '{"farmer_id":"farmer-1","first_name":"Original","version":2}',
    } });
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-1', first_name: 'Changed', version: 2 }),
      { DB: db },
      context,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'idempotency_key_reused' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects reuse of an idempotency key for a different entity', async () => {
    const db = mockDb({ replay: {
      sync_event_id: 'event-original',
      status: 'APPLIED',
      client_version: '2',
      error_json: null,
      entity_type: 'FARMER',
      entity_id: 'farmer-original',
      payload_json: '{"farmer_id":"farmer-original","version":2}',
    } });
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-other', version: 2 }),
      { DB: db },
      context,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'idempotency_key_reused' });
  });

  it('replays a terminally rejected conflict event as REJECTED, not CONFLICT or RECEIVED', async () => {
    const db = mockDb({ replay: {
      sync_event_id: 'event-rejected',
      status: 'REJECTED',
      client_version: '4',
      error_json: JSON.stringify({ reason: 'conflict_rejected', conflict_id: 'conflict-1' }),
      entity_type: 'FARMER',
      entity_id: 'farmer-1',
      payload_json: JSON.stringify({ farmer_id: 'farmer-1', first_name: 'Incoming', version: 4 }),
    } });
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-1', first_name: 'Incoming', version: 4 }, 'event-rejected'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', event_id: 'event-rejected', reason: 'conflict_rejected', conflict_id: 'conflict-1' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('commits entity application, APPLIED status, and audit in one batch', async () => {
    const db = mockDb();
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-new', first_name: 'New', last_name: 'Farmer', village_name: 'Village', version: 1 }, 'event-atomic-apply'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(200);
    const batch = db.calls.find(call => typeof call === 'object' && call.batch === 4);
    expect(batch).toBeTruthy();
    expect(db.calls.some(call => typeof call === 'string' && call.includes("SET status = 'APPLIED'") && call.includes('changes() = 1'))).toBe(true);
    expect(db.calls.some(call => typeof call === 'string' && call.includes("SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM sync_events") && call.includes("status = 'APPLIED'"))).toBe(true);
  });

  it('validates plot GeoJSON and rejects self-intersecting polygons before recording sync events', async () => {
    const db = mockDb();
    const response = await handleSyncIngest(
      request({
        plot_id: 'plot-1', version: 1, farmer_id: 'farmer-1', geometry_type: 'Polygon',
        geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [[[0,0],[1,1],[1,0],[0,1],[0,0]]] }),
        area_hectares: 1000,
      }, 'event-invalid-plot', 'PLOT'),
      { DB: db }, context,
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'self_intersecting_polygon' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('derives plot area and EUDR risk from geometry instead of client-supplied values', async () => {
    const db = mockDb({ farmerReference: { farmer_id: 'farmer-1' } });
    const response = await handleSyncIngest(
      request({
        plot_id: 'plot-1', version: 1, farmer_id: 'farmer-1', geometry_type: 'Polygon',
        geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]] }),
        area_hectares: 9999, eudr_deforestation_risk: 'FAIL',
      }, 'event-valid-plot', 'PLOT'),
      { DB: db }, context,
    );
    expect(response.status).toBe(200);
    const plotUpsert = db.calls.find(call => typeof call === 'object' && call.query?.includes('INSERT INTO plots'));
    expect(plotUpsert).toBeTruthy();
    expect(plotUpsert.args).not.toContain(9999);
    expect(plotUpsert.args).not.toContain('FAIL');
    expect(plotUpsert.args).toContain('WARNING');
    expect(plotUpsert.args.some(value => typeof value === 'number' && value > 1 && value < 2)).toBe(true);
  });

  it('preserves stale writes as conflicts', async () => {
    const db = mockDb({ existing: {
      farmer_id: 'farmer-1', organization_id: 'org-1', project_id: 'project-1', version: 5,
      first_name: 'Existing', last_name: 'Farmer', village_name: 'Village', qr_code_hash: 'hash-1',
    } });
    const response = await handleSyncIngest(request({ farmer_id: 'farmer-1', first_name: 'Incoming', last_name: 'Farmer', village_name: 'Village', qr_code_hash: 'hash-2', version: 4 }, 'event-stale'), { DB: db }, context);
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.status).toBe('CONFLICT');
    expect(body.server_version).toBe(5);
    expect(body.conflict_id).toBeTruthy();
    expect(db.calls.some(call => typeof call === 'object' && call.batch === 3)).toBe(true);
  });

  it('preserves a conflict when a concurrent write wins after the initial version read', async () => {
    const db = mockDb({ existing: {
      farmer_id: 'farmer-1', organization_id: 'org-1', project_id: 'project-1', version: 5,
      first_name: 'Existing', last_name: 'Farmer', village_name: 'Village', qr_code_hash: 'hash-1',
    } });
    let batches = 0;
    db.batch = async statements => {
      batches += 1;
      if (batches === 1) return [{ success: true }, { success: true, meta: { changes: 0 } }, { success: true, meta: { changes: 0 } }, { success: true, meta: { changes: 0 } }];
      return statements.map(() => ({ success: true }));
    };
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-1', first_name: 'Concurrent', last_name: 'Farmer', village_name: 'Village', qr_code_hash: 'hash-2', version: 6 }, 'event-race'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ status: 'CONFLICT', reason: 'concurrent_version_conflict', server_version: 5 });
    expect(batches).toBe(2);
    expect(db.calls.some(call => typeof call === 'string' && call.includes('WHERE farmers.version < excluded.version AND farmers.organization_id = excluded.organization_id AND farmers.project_id IS excluded.project_id'))).toBe(true);
  });

  it('rejects a concurrent insert won by another tenant without copying its row into conflicts', async () => {
    const db = mockDb({
      latestAfterRace: {
        farmer_id: 'farmer-race',
        organization_id: 'org-2',
        project_id: 'project-2',
        version: 7,
        first_name: 'Private',
        last_name: 'Tenant',
      },
    });
    let batches = 0;
    db.batch = async statements => {
      batches += 1;
      if (batches === 1) return [{ success: true }, { success: true, meta: { changes: 0 } }, { success: true, meta: { changes: 0 } }, { success: true, meta: { changes: 0 } }];
      return statements.map(() => ({ success: true }));
    };
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-race', first_name: 'Incoming', last_name: 'Farmer', village_name: 'Village', qr_code_hash: 'hash-race', version: 1 }, 'event-cross-tenant-race'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'tenant_boundary_violation' });
    expect(batches).toBe(2);
    expect(db.calls.some(call => typeof call === 'string' && call.includes('INSERT INTO conflicts'))).toBe(false);
    expect(db.calls.some(call => typeof call === 'string' && call.includes("UPDATE sync_events SET status = 'REJECTED'"))).toBe(true);
  });

  it('rejects an entity owned by another organization', async () => {
    const db = mockDb({ existing: { farmer_id: 'farmer-1', organization_id: 'org-2', project_id: 'project-2', version: 2 } });
    const response = await handleSyncIngest(request({ farmer_id: 'farmer-1', version: 3 }, 'event-cross-tenant'), { DB: db }, context);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: 'tenant_boundary_violation' });
  });
});


describe('sync relationship tenant boundaries', () => {
  it('rejects a plot that references a farmer outside the selected project', async () => {
    const db = mockDb({ farmerReference: null });
    const response = await handleSyncIngest(
      request({ plot_id: 'plot-new', farmer_id: 'farmer-other', geometry_type: 'Polygon', geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]] }), area_hectares: 1, version: 1 }, 'event-foreign-farmer', 'PLOT'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'reference_not_found' });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('SELECT farmer_id FROM farmers') && call.args.join('|') === 'farmer-other|org-1|project-1')).toBe(true);
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('accepts a plot that references a farmer in the same project', async () => {
    const db = mockDb({ farmerReference: { farmer_id: 'farmer-1' } });
    const response = await handleSyncIngest(
      request({ plot_id: 'plot-new', farmer_id: 'farmer-1', geometry_type: 'Polygon', geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]] }), area_hectares: 1, version: 1 }, 'event-valid-farmer', 'PLOT'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
  });
});


describe('schema sync authorization', () => {
  it('requires project management permission to publish survey schemas', async () => {
    const db = mockDb({ memberRole: 'FIELD_AGENT' });
    const response = await handleSyncIngest(
      request({ schema_id: 'crop-survey', version: 1, title: 'Crop survey', schema_json: '{}' }, 'event-schema-agent', 'SCHEMA'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'forbidden' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('allows a project manager to publish survey schemas', async () => {
    const db = mockDb({ memberRole: 'MANAGER' });
    const response = await handleSyncIngest(
      request({ schema_id: 'crop-survey', version: 1, title: 'Crop survey', schema_json: '{}' }, 'event-schema-manager', 'SCHEMA'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 1 });
  });

  it('loads the latest tenant-owned schema version and publishes only the next immutable version', async () => {
    const db = mockDb({
      memberRole: 'MANAGER',
      schemaLatest: { schema_id: 'crop-survey', version: 3, organization_id: 'org-1', project_id: 'project-1' },
    });
    const response = await handleSyncIngest(
      request({ schema_id: 'crop-survey', version: 4, title: 'Crop survey v4', schema_json: '{}' }, 'event-schema-v4', 'SCHEMA'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'SUCCESS', version: 4 });
    const latestRead = db.calls.find(call => typeof call === 'object' && call.query?.includes('SELECT * FROM survey_schemas'));
    expect(latestRead.query).toContain('ORDER BY version DESC');
    const insert = db.calls.find(call => typeof call === 'object' && call.query?.includes('INSERT INTO survey_schemas'));
    expect(insert.query).toContain('ON CONFLICT (schema_id, version) DO NOTHING');
    expect(insert.query).not.toContain('DO UPDATE');
  });

  it('turns a concurrent publication of the same next version into a version conflict', async () => {
    const db = mockDb({
      memberRole: 'MANAGER',
      schemaLatest: { schema_id: 'crop-survey', version: 3, organization_id: 'org-1', project_id: 'project-1' },
      schemaLatestAfterRace: { schema_id: 'crop-survey', version: 4, organization_id: 'org-1', project_id: 'project-1' },
    });
    let batches = 0;
    db.batch = async statements => {
      batches += 1;
      if (batches === 1) return [
        { success: true, meta: { changes: 1 } },
        { success: true, meta: { changes: 0 } },
        { success: true, meta: { changes: 0 } },
        { success: true, meta: { changes: 0 } },
      ];
      return statements.map(() => ({ success: true, meta: { changes: 1 } }));
    };
    const response = await handleSyncIngest(
      request({ schema_id: 'crop-survey', version: 4, title: 'Crop survey v4', schema_json: '{}' }, 'event-schema-v4-race', 'SCHEMA'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ status: 'CONFLICT', reason: 'concurrent_version_conflict', server_version: 4 });
    expect(batches).toBe(2);
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO conflicts'))).toBe(true);
  });

  it('rejects schema version gaps instead of allowing out-of-order publication', async () => {
    const db = mockDb({
      memberRole: 'MANAGER',
      schemaLatest: { schema_id: 'crop-survey', version: 3, organization_id: 'org-1', project_id: 'project-1' },
    });
    const response = await handleSyncIngest(
      request({ schema_id: 'crop-survey', version: 5, title: 'Crop survey v5', schema_json: '{}' }, 'event-schema-v5-gap', 'SCHEMA'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ status: 'REJECTED', reason: 'schema_version_gap', latest_version: 3 });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });

  it('rejects stale schema versions without mutating a previously published version', async () => {
    const db = mockDb({
      memberRole: 'MANAGER',
      schemaLatest: { schema_id: 'crop-survey', version: 3, organization_id: 'org-1', project_id: 'project-1' },
    });
    const response = await handleSyncIngest(
      request({ schema_id: 'crop-survey', version: 2, title: 'Stale schema', schema_json: '{}' }, 'event-schema-v2-stale', 'SCHEMA'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ status: 'CONFLICT', reason: 'stale_version', server_version: 3 });
    expect(db.calls.some(call => typeof call === 'object' && call.query?.includes('INSERT INTO survey_schemas'))).toBe(false);
  });
});


describe('survey agent relationship boundaries', () => {
  function referenceEnv(agent) {
    const calls = [];
    return {
      calls,
      DB: {
        prepare(query) {
          return {
            bind(...args) {
              calls.push({ query, args });
              return {
                first: async () => {
                  if (query.includes('FROM farmers')) return { farmer_id: 'farmer-1' };
                  if (query.includes('FROM survey_schemas')) return { schema_id: 'schema-1' };
                  if (query.includes('FROM project_members')) {
                    if (!agent || agent.status !== 'ACTIVE' || !['MANAGER', 'FIELD_AGENT'].includes(agent.role)) return null;
                    return agent;
                  }
                  return null;
                },
              };
            },
          };
        },
      },
    };
  }

  const agentContext = { ...context, userId: 'agent-1' };

  const survey = {
    farmer_id: 'farmer-1',
    agent_id: 'agent-1',
    schema_id: 'schema-1',
    schema_version: 1,
  };

  it('accepts a survey attributed to an active field agent in the same project', async () => {
    const env = referenceEnv({ user_id: 'agent-1', role: 'FIELD_AGENT', status: 'ACTIVE' });
    await expect(syncReferencesBelongToProject(env, agentContext, 'project-1', 'SURVEY', survey)).resolves.toBe(true);
    expect(env.calls.some(call => call.query.includes("role IN ('MANAGER', 'FIELD_AGENT')") && call.args.join('|') === 'project-1|agent-1')).toBe(true);
  });

  it('accepts an active project manager as the survey agent', async () => {
    const env = referenceEnv({ user_id: 'agent-1', role: 'MANAGER', status: 'ACTIVE' });
    await expect(syncReferencesBelongToProject(env, agentContext, 'project-1', 'SURVEY', survey)).resolves.toBe(true);
  });


  it('rejects attribution to another active member even when that member has an operational role', async () => {
    const env = referenceEnv({ user_id: 'agent-1', role: 'FIELD_AGENT', status: 'ACTIVE' });
    await expect(syncReferencesBelongToProject(env, context, 'project-1', 'SURVEY', survey)).resolves.toBe(false);
    expect(env.calls.some(call => call.query.includes('FROM project_members'))).toBe(false);
  });

  it('rejects a survey attributed to a user who is not an active project member', async () => {
    const env = referenceEnv(null);
    await expect(syncReferencesBelongToProject(env, agentContext, 'project-1', 'SURVEY', survey)).resolves.toBe(false);
  });

  it('rejects surveys attributed to read-only or reviewer project members', async () => {
    for (const role of ['REVIEWER', 'VIEWER']) {
      const env = referenceEnv({ user_id: 'agent-1', role, status: 'ACTIVE' });
      await expect(syncReferencesBelongToProject(env, context, 'project-1', 'SURVEY', survey)).resolves.toBe(false);
    }
  });

  it('rejects surveys attributed to a removed project member', async () => {
    const env = referenceEnv({ user_id: 'agent-1', role: 'FIELD_AGENT', status: 'REMOVED' });
    await expect(syncReferencesBelongToProject(env, context, 'project-1', 'SURVEY', survey)).resolves.toBe(false);
  });

  it('rejects surveys without an agent identity', async () => {
    const env = referenceEnv(null);
    await expect(syncReferencesBelongToProject(env, agentContext, 'project-1', 'SURVEY', { ...survey, agent_id: null })).resolves.toBe(false);
  });
});


describe('sync server-owned metadata boundaries', () => {
  it('overrides client-supplied tenant, actor, lifecycle, and device metadata', async () => {
    const db = mockDb();
    const req = new Request('https://example.test/api/sync/ingest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Entity-Type': 'FARMER',
        'X-Project-ID': 'project-1',
        'X-Device-ID': 'device-authenticated',
        'Idempotency-Key': 'event-metadata-boundary',
      },
      body: JSON.stringify({
        farmer_id: 'farmer-new',
        organization_id: 'org-attacker',
        project_id: 'project-attacker',
        created_by: 'attacker',
        updated_by: 'attacker',
        created_at: '2000-01-01T00:00:00.000Z',
        updated_at: '2000-01-01T00:00:00.000Z',
        deleted_at: '2000-01-01T00:00:00.000Z',
        sync_status: 'PENDING',
        device_id: 'device-attacker',
        version: 1,
      }),
    });
    const response = await handleSyncIngest(req, { DB: db }, context);
    expect(response.status).toBe(200);
    const upsert = db.calls.find(call => typeof call === 'object' && call.query?.includes('INSERT INTO farmers'));
    expect(upsert).toBeTruthy();
    const columns = upsert.query.match(/INSERT INTO farmers \(([^)]+)\)/)[1].split(', ');
    const values = Object.fromEntries(columns.map((column, index) => [column, upsert.args[index]]));
    expect(values.organization_id).toBe('org-1');
    expect(values.project_id).toBe('project-1');
    expect(values.created_by).toBe('user-1');
    expect(values.updated_by).toBe('user-1');
    expect(values.deleted_at).toBeNull();
    expect(values.sync_status).toBe('SYNCED');
    expect(values.device_id).toBe('device-authenticated');
    expect(values.created_at).not.toBe('2000-01-01T00:00:00.000Z');
    const auditCall = db.calls.find(call => typeof call === 'object' && call.query?.includes('INSERT INTO audit_log'));
    expect(auditCall.args[6]).toBe('device-authenticated');
  });



  it('does not invent creator attribution when updating an unassigned legacy farmer', async () => {
    const db = mockDb({ existing: {
      farmer_id: 'farmer-legacy',
      organization_id: 'org-1',
      project_id: 'project-1',
      created_by: null,
      created_at: null,
      version: 1,
    } });
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-legacy', first_name: 'Updated', version: 2 }, 'event-legacy-attribution'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(200);
    const upsert = db.calls.find(call => typeof call === 'object' && call.query?.includes('INSERT INTO farmers'));
    const columns = upsert.query.match(/INSERT INTO farmers \(([^)]+)\)/)[1].split(', ');
    const values = Object.fromEntries(columns.map((column, index) => [column, upsert.args[index]]));
    expect(values.created_by).toBeNull();
    expect(values.created_at).toBeNull();
    expect(values.updated_by).toBe('user-1');
  });

  it('does not allow sync to modify a soft-deleted farmer', async () => {
    const db = mockDb({ existing: {
      farmer_id: 'farmer-1',
      organization_id: 'org-1',
      project_id: 'project-1',
      version: 2,
      deleted_at: '2026-12-01T00:00:00.000Z',
    } });
    const response = await handleSyncIngest(
      request({ farmer_id: 'farmer-1', first_name: 'Resurrected', version: 3 }, 'event-resurrect'),
      { DB: db },
      context,
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ reason: 'resource_deleted' });
    expect(db.calls.some(call => typeof call === 'object' && call.batch)).toBe(false);
  });
});
