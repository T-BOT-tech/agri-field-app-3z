import { describe, expect, it } from 'vitest';
import { handleEvidenceConflictApi } from '../evidence-api.js';
import { generateSurveyProofV2, sha256Hex } from '@agri-field/shared';

const HASH = 'a'.repeat(64);

function mockEnv({ farmerExists = true, farmerDeleted = false, farmerRow = null, plotRow = null, activeFarmerExists = true, evidence = null, conflict = null, upload = null, memberRole = 'MANAGER', updateChanges = 1, batchFirstChanges = null, batchError = null, surveyRow = null, surveySchema = null, surveyAgent = true, incomingEvent = null, surveyEvidenceRows = [] } = {}) {
  const rows = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              async first() {
                if (sql.includes('FROM projects')) return { id: args[0], organization_id: 'org-1', status: 'ACTIVE' };
                if (sql.includes('FROM project_members')) {
                  if (sql.includes("role IN ('MANAGER', 'FIELD_AGENT')")) return surveyAgent ? { user_id: args[1] } : null;
                  return { role: memberRole, status: 'ACTIVE' };
                }
                if (sql.includes('FROM surveys')) return surveyRow;
                if (sql.includes('FROM survey_schemas')) return surveySchema;
                if (sql.includes('FROM sync_events')) return incomingEvent;
                if (sql.includes('FROM plots')) { rows.push({ sql, args }); return plotRow || { plot_id: args[0], farmer_id: 'farmer-1', version: 2, geometry_type: 'Polygon', geojson_data: '{\"type\":\"Polygon\",\"coordinates\":[[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]]}', area_hectares: 1.2, eudr_deforestation_risk: 'PASS' }; }
                if (sql.includes('FROM farmers')) { rows.push({ sql, args }); return farmerExists && activeFarmerExists && !(farmerDeleted && sql.includes('deleted_at IS NULL')) ? (farmerRow || { farmer_id: args[0], version: 2, first_name: 'Current', last_name: 'Farmer', village_name: 'Village', deleted_at: farmerDeleted ? '2026-01-01T00:00:00.000Z' : null }) : null; }
                if (sql.includes('FROM evidence') && sql.includes("entity_type = 'SURVEY'")) return surveyEvidenceRows.find(row => row.evidence_id === args[0] && row.organization_id === args[1] && row.project_id === args[2] && row.entity_type === 'SURVEY' && row.entity_id === args[3] && row.evidence_type === 'PHOTO') || null;
                if (sql.includes('FROM evidence') && sql.includes('WHERE evidence_id = ?')) return evidence?.evidence_id === args[0] ? evidence : null;
                if (sql.includes('FROM evidence') && sql.includes('content_hash')) return evidence?.content_hash === args[1] ? evidence : null;
                if (sql.includes('FROM conflicts') && sql.includes('conflict_id')) { rows.push({ sql, args }); return conflict || null; }
                return null;
              },
              async all() { rows.push({ sql, args }); return { results: [] }; },
              sql,
              args,
              async run() { rows.push({ sql, args }); return { meta: { changes: sql.startsWith('UPDATE evidence') || sql.startsWith('UPDATE conflicts') ? updateChanges : 1 } }; },
            };
          },
        };
      },
      async batch(statements) {
        if (batchError) throw batchError;
        const changes = statements[0]?.sql?.startsWith('UPDATE') ? (batchFirstChanges ?? updateChanges) : 1;
        return statements.map((statement, index) => {
          if (index === 0 || changes === 1) rows.push({ sql: statement.sql, args: statement.args, batch: true });
          return { meta: { changes: index === 0 ? changes : (statement.sql.includes('WHERE changes() = 1') ? (changes ? 1 : 0) : 1) } };
        });
      },
    },
    EVIDENCE: upload || {
      async put() { return { etag: 'etag-1' }; },
      async get() { return null; },
    },
    _rows: rows,
  };
  return env;
}

const context = { userId: 'user-1', organizationId: 'org-1', role: 'MANAGER' };

it('requires a project boundary', async () => {
  const response = await handleEvidenceConflictApi(
    new Request('https://worker.test/api/v1/evidence', { method: 'GET' }),
    mockEnv(),
    context,
    new URL('https://worker.test/api/v1/evidence'),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: 'project_id_required' });
});

function surveyApplyFixture(overrides = {}) {
  const incoming = {
    survey_id: 'survey-1',
    plot_id: null,
    farmer_id: 'farmer-1',
    agent_id: 'agent-1',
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
  };
  const schema = {
    schema_id: 'schema-1',
    schema_json: JSON.stringify({ fields: [
      { id: 'estimated_yield_kg', type: 'number', required: true, min: 0 },
      { id: 'pest_infestation_level', type: 'select', required: true, options: ['None', 'Low', 'Medium', 'High'] },
    ] }),
  };
  const conflict = {
    conflict_id: 'conflict-survey',
    organization_id: 'org-1',
    project_id: 'project-1',
    entity_type: 'SURVEY',
    entity_id: 'survey-1',
    incoming_event_id: 'event-survey',
    current_version: 2,
    incoming_version: 1,
    resolution_status: 'OPEN',
    incoming_payload_json: '',
  };
  const current = {
    survey_id: 'survey-1',
    organization_id: 'org-1',
    project_id: 'project-1',
    farmer_id: 'farmer-1',
    agent_id: 'agent-1',
    schema_id: 'schema-1',
    schema_version: 1,
    estimated_yield_kg: 10,
    actual_harvest_kg: null,
    pest_infestation_level: 'None',
    survey_duration_seconds: 80,
    form_data_json: JSON.stringify({ estimated_yield_kg: 10, pest_infestation_level: 'None' }),
    confidence_rating: 'HIGH',
    photo_manifest_json: null,
    merkle_proof_hash: 'v2:old',
    gps_latitude: null,
    gps_longitude: null,
    gps_accuracy_meters: null,
    version: 2,
  };
  const event = { actor_id: 'agent-1', entity_type: 'SURVEY', entity_id: 'survey-1', status: 'CONFLICT' };
  return { incoming: { ...incoming, ...overrides.incoming }, schema: overrides.schema || schema, conflict: { ...conflict, ...overrides.conflict }, current: { ...current, ...overrides.current }, event: { ...event, ...overrides.event } };
}

async function applySurveyConflict({ fixture = surveyApplyFixture(), envOverrides = {} } = {}) {
  fixture.incoming.merkle_proof_hash = await generateSurveyProofV2(fixture.incoming);
  fixture.conflict.incoming_payload_json = JSON.stringify(fixture.incoming);
  const url = new URL('https://worker.test/api/v1/conflicts/conflict-survey?project_id=project-1');
  const env = mockEnv({
    conflict: fixture.conflict,
    surveyRow: fixture.current,
    surveySchema: fixture.schema,
    incomingEvent: fixture.event,
    ...envOverrides,
  });
  const response = await handleEvidenceConflictApi(
    new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }),
    env,
    context,
    url,
  );
  return { response, env, fixture };
}

async function applySurveyPhotoFixture({ evidenceOverrides = {}, objectOverrides = {}, objectMissing = false, currentManifest = false, envOverrides = {} } = {}) {
  const bytes = new TextEncoder().encode('photo-fixture-bytes');
  const hash = await sha256Hex('photo-fixture-bytes');
  const manifest = JSON.stringify({ version: 1, items: [{ evidence_id: 'ev-photo-fixture', content_hash: hash }] });
  const fixture = surveyApplyFixture({
    incoming: { photo_manifest_json: manifest },
    ...(currentManifest ? { current: { photo_manifest_json: manifest } } : {}),
  });
  const evidence = {
    evidence_id: 'ev-photo-fixture', organization_id: 'org-1', project_id: 'project-1',
    entity_type: 'SURVEY', entity_id: 'survey-1', evidence_type: 'PHOTO',
    storage_key: 'evidence/org-1/project-1/ev-photo-fixture/photo.jpg',
    content_hash: hash, status: 'PENDING', uploaded_at: '2026-12-01T10:00:00.000Z',
    content_length: bytes.byteLength, content_type: 'image/jpeg',
    ...evidenceOverrides,
  };
  const { response, env } = await applySurveyConflict({
    fixture,
    envOverrides: {
      surveyEvidenceRows: [evidence],
      upload: {
        async get() {
          if (objectMissing) return null;
          return {
            size: objectOverrides.size ?? bytes.byteLength,
            customMetadata: {
              evidenceId: evidence.evidence_id, organizationId: 'org-1',
              projectId: 'project-1', contentHash: hash,
              ...objectOverrides.metadata,
            },
            async arrayBuffer() {
              const body = objectOverrides.bytes || bytes;
              return body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
            },
          };
        },
      },
      ...envOverrides,
    },
  });
  return { response, env, evidence, manifest, hash };
}

describe('survey conflict application', () => {
  it('applies a valid v2 survey snapshot with version CAS and atomic event/conflict/audit transitions', async () => {
    const { response, env } = await applySurveyConflict();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      conflict_id: 'conflict-survey', resolution_status: 'APPLIED', entity_type: 'SURVEY', entity_id: 'survey-1', version: 3,
    });
    const statements = env._rows.filter(row => row.batch);
    expect(statements).toHaveLength(4);
    const surveyUpdate = statements[0].sql;
    expect(surveyUpdate).toContain('UPDATE surveys SET');
    expect(surveyUpdate).toContain('version = ?');
    expect(surveyUpdate).toContain("resolution_status = 'OPEN'");
    expect(surveyUpdate).toContain("e.status = 'CONFLICT'");
    expect(surveyUpdate).toContain('photo_manifest_json = ?');
    expect(statements[1].sql).toContain("SET status = 'APPLIED'");
    expect(statements[2].sql).toContain("resolution_status = 'APPLIED'");
    expect(statements[3].sql).toContain("'CONFLICT_INCOMING_APPLIED'");
  });

  it('rejects a tampered v2 snapshot before any database mutation', async () => {
    const fixture = surveyApplyFixture();
    fixture.incoming.merkle_proof_hash = await generateSurveyProofV2(fixture.incoming);
    fixture.incoming.form_data_json = JSON.stringify({ estimated_yield_kg: 999, pest_infestation_level: 'High' });
    fixture.conflict.incoming_payload_json = JSON.stringify(fixture.incoming);
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-survey?project_id=project-1');
    const env = mockEnv({ conflict: fixture.conflict, surveyRow: fixture.current, surveySchema: fixture.schema, incomingEvent: fixture.event });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'tampered_data', proof_version: 2 });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects legacy v1 survey conflicts because the original client timestamp is unavailable', async () => {
    const fixture = surveyApplyFixture({ incoming: { merkle_proof_hash: HASH } });
    fixture.conflict.incoming_payload_json = JSON.stringify(fixture.incoming);
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-survey?project_id=project-1');
    const env = mockEnv({ conflict: fixture.conflict, surveyRow: fixture.current });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'legacy_survey_proof_not_applicable' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects legacy unversioned evidence manifests without mutation', async () => {
    const fixture = surveyApplyFixture({ incoming: { photo_manifest_json: JSON.stringify(['ev-unverified']) } });
    const { response, env } = await applySurveyConflict({ fixture });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'survey_evidence_manifest_invalid' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('applies a photo manifest only after exact D1 ownership and R2 bytes are verified', async () => {
    const bytes = new TextEncoder().encode('verified-photo-bytes');
    const hash = await sha256Hex('verified-photo-bytes');
    const manifest = JSON.stringify({ version: 1, items: [{ evidence_id: 'ev-photo-1', content_hash: hash }] });
    const fixture = surveyApplyFixture({ incoming: { photo_manifest_json: manifest } });
    const evidence = {
      evidence_id: 'ev-photo-1', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'SURVEY', entity_id: 'survey-1', evidence_type: 'PHOTO',
      storage_key: 'evidence/org-1/project-1/ev-photo-1/photo.jpg',
      content_hash: hash, status: 'PENDING', uploaded_at: '2026-12-01T10:00:00.000Z',
      content_length: bytes.byteLength, content_type: 'image/jpeg',
    };
    const { response, env } = await applySurveyConflict({
      fixture,
      envOverrides: {
        surveyEvidenceRows: [evidence],
        upload: {
          async put() {},
          async get() {
            return {
              size: bytes.byteLength,
              customMetadata: { evidenceId: evidence.evidence_id, organizationId: 'org-1', projectId: 'project-1', contentHash: hash },
              async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); },
            };
          },
        },
      },
    });
    expect(response.status).toBe(200);
    expect(env._rows.filter(row => row.batch)).toHaveLength(4);
    expect(env._rows.some(row => row.sql?.includes("entity_type = 'SURVEY'") && row.sql.includes('FROM evidence'))).toBe(true);
  });

  it('rejects R2 bytes that do not match the manifest hash', async () => {
    const claimedHash = await sha256Hex('claimed-photo');
    const actualBytes = new TextEncoder().encode('different-photo');
    const manifest = JSON.stringify({ version: 1, items: [{ evidence_id: 'ev-photo-mismatch', content_hash: claimedHash }] });
    const fixture = surveyApplyFixture({ incoming: { photo_manifest_json: manifest } });
    const evidence = {
      evidence_id: 'ev-photo-mismatch', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'SURVEY', entity_id: 'survey-1', evidence_type: 'PHOTO',
      storage_key: 'evidence/org-1/project-1/ev-photo-mismatch/photo.jpg',
      content_hash: claimedHash, status: 'PENDING', uploaded_at: '2026-12-01T10:00:00.000Z',
      content_length: actualBytes.byteLength, content_type: 'image/jpeg',
    };
    const { response, env } = await applySurveyConflict({
      fixture,
      envOverrides: {
        surveyEvidenceRows: [evidence],
        upload: {
          async get() {
            return {
              size: actualBytes.byteLength,
              customMetadata: { evidenceId: evidence.evidence_id, organizationId: 'org-1', projectId: 'project-1', contentHash: claimedHash },
              async arrayBuffer() { return actualBytes.buffer.slice(actualBytes.byteOffset, actualBytes.byteOffset + actualBytes.byteLength); },
            };
          },
        },
      },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_evidence_object_content_mismatch' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects a photo reference owned by another survey', async () => {
    const hash = await sha256Hex('photo');
    const manifest = JSON.stringify({ version: 1, items: [{ evidence_id: 'ev-photo-2', content_hash: hash }] });
    const fixture = surveyApplyFixture({ incoming: { photo_manifest_json: manifest } });
    const { response, env } = await applySurveyConflict({
      fixture,
      envOverrides: { surveyEvidenceRows: [{
        evidence_id: 'ev-photo-2', organization_id: 'org-1', project_id: 'project-1',
        entity_type: 'SURVEY', entity_id: 'survey-other', evidence_type: 'PHOTO',
        storage_key: 'evidence/org-1/project-1/ev-photo-2/photo.jpg',
        content_hash: hash, status: 'PENDING', uploaded_at: '2026-12-01T10:00:00.000Z', content_length: 5, content_type: 'image/jpeg',
      }] },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_evidence_reference_not_found' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects evidence without a completed binary upload', async () => {
    const hash = await sha256Hex('photo');
    const manifest = JSON.stringify({ version: 1, items: [{ evidence_id: 'ev-photo-3', content_hash: hash }] });
    const fixture = surveyApplyFixture({ incoming: { photo_manifest_json: manifest } });
    const { response, env } = await applySurveyConflict({
      fixture,
      envOverrides: { surveyEvidenceRows: [{
        evidence_id: 'ev-photo-3', organization_id: 'org-1', project_id: 'project-1',
        entity_type: 'SURVEY', entity_id: 'survey-1', evidence_type: 'PHOTO',
        storage_key: 'evidence/org-1/project-1/ev-photo-3/photo.jpg',
        content_hash: hash, status: 'PENDING', uploaded_at: null, content_length: 5, content_type: 'image/jpeg',
      }] },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_evidence_provenance_invalid' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects evidence from another organization or project before mutation', async () => {
    for (const overrides of [
      { organization_id: 'org-other' },
      { project_id: 'project-other' },
    ]) {
      const { response, env } = await applySurveyPhotoFixture({ evidenceOverrides: overrides });
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'survey_evidence_reference_not_found' });
      expect(env._rows.some(row => row.batch)).toBe(false);
    }
  });

  it('rejects evidence attached to a different entity or with a non-PHOTO evidence type', async () => {
    for (const overrides of [
      { entity_type: 'FARMER' },
      { evidence_type: 'DOCUMENT' },
    ]) {
      const { response, env } = await applySurveyPhotoFixture({ evidenceOverrides: overrides });
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'survey_evidence_reference_not_found' });
      expect(env._rows.some(row => row.batch)).toBe(false);
    }
  });

  it('rejects rejected evidence and non-image content types', async () => {
    for (const overrides of [
      { status: 'REJECTED' },
      { content_type: 'application/pdf' },
    ]) {
      const { response, env } = await applySurveyPhotoFixture({ evidenceOverrides: overrides });
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'survey_evidence_provenance_invalid' });
      expect(env._rows.some(row => row.batch)).toBe(false);
    }
  });

  it('rejects missing R2 objects and mismatched R2 provenance metadata', async () => {
    const missing = await applySurveyPhotoFixture({ objectMissing: true });
    expect(missing.response.status).toBe(409);
    expect(await missing.response.json()).toEqual({ error: 'survey_evidence_object_missing' });
    expect(missing.env._rows.some(row => row.batch)).toBe(false);

    const mismatched = await applySurveyPhotoFixture({ objectOverrides: { metadata: { organizationId: 'org-other' } } });
    expect(mismatched.response.status).toBe(409);
    expect(await mismatched.response.json()).toEqual({ error: 'survey_evidence_object_provenance_invalid' });
    expect(mismatched.env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects R2 object size mismatches before any database mutation', async () => {
    const { response, env } = await applySurveyPhotoFixture({ objectOverrides: { size: 999 } });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_evidence_object_provenance_invalid' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('verifies the existing server manifest as well as the incoming manifest', async () => {
    const { response, env } = await applySurveyPhotoFixture({
      currentManifest: true,
      evidenceOverrides: { content_hash: 'f'.repeat(64) },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_evidence_provenance_invalid' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rechecks verified photo ownership and review state in the survey CAS SQL', async () => {
    const { response, env } = await applySurveyPhotoFixture();
    expect(response.status).toBe(200);
    const update = env._rows.find(row => row.batch && row.sql.includes('UPDATE surveys SET'));
    expect(update.sql).toContain("ev.status IN ('PENDING', 'VERIFIED')");
    expect(update.sql).toContain("ev.entity_type = 'SURVEY'");
    expect(update.sql).toContain("ev.evidence_type = 'PHOTO'");
    expect(update.sql).toContain('ev.uploaded_at IS NOT NULL');
    expect(update.args).toContain('ev-photo-fixture');
  });

  it('handles a zero-row survey CAS when evidence changes during preflight', async () => {
    // Preflight sees a valid PENDING photo and verifies its R2 bytes. The
    // Model D1 returning zero changes for the guarded first UPDATE after an
    // evidence status race. changes() must suppress dependent event/conflict/
    // audit statements; no later state transition may be reported as applied.
    const { response, env } = await applySurveyPhotoFixture({
      envOverrides: { batchFirstChanges: 0 },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'conflict_apply_race' });
    expect(env._rows.filter(row => row.batch)).toHaveLength(1);
    expect(env._rows.find(row => row.batch).sql).toContain('UPDATE surveys SET');
  });

  it('rejects schema-invalid answers even when the snapshot proof is valid', async () => {
    const fixture = surveyApplyFixture({ incoming: { form_data_json: JSON.stringify({ estimated_yield_kg: 12 }) } });
    const { response, env } = await applySurveyConflict({ fixture });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: 'required_survey_answer_missing', field: 'pest_infestation_level' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects survey conflicts whose top-level measurements disagree with form answers', async () => {
    const fixture = surveyApplyFixture({ incoming: { estimated_yield_kg: 18 } });
    const { response, env } = await applySurveyConflict({ fixture });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'survey_answer_projection_mismatch', field: 'estimated_yield_kg' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects a stale current survey version without mutation', async () => {
    const fixture = surveyApplyFixture({ current: { version: 3 } });
    const { response, env } = await applySurveyConflict({ fixture });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'version_conflict', current_version: 3 });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects a survey whose farmer has been soft-deleted', async () => {
    const { response, env } = await applySurveyConflict({ envOverrides: { farmerDeleted: true } });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'farmer_not_found' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects a survey plot that belongs to a different farmer', async () => {
    const fixture = surveyApplyFixture({ incoming: { plot_id: 'plot-1' } });
    const { response, env } = await applySurveyConflict({ fixture, envOverrides: { plotRow: { plot_id: 'plot-1', farmer_id: 'farmer-other' } } });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'plot_farmer_relationship_invalid' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects an incoming survey event whose actor does not match the attributed agent', async () => {
    const fixture = surveyApplyFixture();
    fixture.event.actor_id = 'agent-other';
    const { response, env } = await applySurveyConflict({ fixture });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_conflict_event_invalid' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects a survey whose original agent is no longer an active project operator', async () => {
    const { response, env } = await applySurveyConflict({ envOverrides: { surveyAgent: false } });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'survey_agent_not_active' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });
});

describe('evidence metadata', () => {
  it('rejects an entity outside the supported evidence entity types', async () => {
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ entity_type: 'ORGANIZATION', entity_id: 'org-1', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: HASH }),
        headers: { 'Content-Type': 'application/json' },
      }),
      mockEnv(),
      context,
      url,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid_entity_type' });
  });

  it('rejects an evidence record whose referenced farmer is not in the project', async () => {
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ entity_type: 'FARMER', entity_id: 'farmer-404', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: HASH }),
        headers: { 'Content-Type': 'application/json' },
      }),
      mockEnv({ farmerExists: false }),
      context,
      url,
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'entity_not_found' });
  });

  it('rejects new evidence attached to a soft-deleted farmer', async () => {
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const env = mockEnv({ farmerDeleted: true });
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ entity_type: 'FARMER', entity_id: 'farmer-deleted', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: HASH }),
        headers: { 'Content-Type': 'application/json' },
      }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'entity_not_found' });
    expect(env._rows.some(row => row.sql.includes('FROM farmers') && row.sql.includes('deleted_at IS NULL'))).toBe(true);
    expect(env._rows.some(row => row.sql.startsWith('INSERT INTO evidence'))).toBe(false);
  });

  it('returns an existing evidence row only for an exact same-provenance retry', async () => {
    const existing = {
      evidence_id: 'ev-existing',
      organization_id: 'org-1',
      project_id: 'project-1',
      entity_type: 'FARMER',
      entity_id: 'farmer-1',
      evidence_type: 'PHOTO',
      storage_key: 'evidence/org-1/project-1/ev-existing/photo.jpg',
      content_hash: HASH,
      status: 'PENDING',
    };
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const env = mockEnv({ evidence: existing });
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ evidence_id: 'ev-existing', entity_type: 'FARMER', entity_id: 'farmer-1', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: HASH }),
        headers: { 'Content-Type': 'application/json' },
      }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ evidence_id: 'ev-existing', entity_id: 'farmer-1', content_hash: HASH });
    expect(env._rows.some(row => row.sql?.startsWith('INSERT INTO evidence'))).toBe(false);
  });

  it('rejects reuse of an evidence ID for a different entity', async () => {
    const existing = {
      evidence_id: 'ev-existing',
      organization_id: 'org-1',
      project_id: 'project-1',
      entity_type: 'FARMER',
      entity_id: 'farmer-1',
      evidence_type: 'PHOTO',
      storage_key: 'evidence/org-1/project-1/ev-existing/photo.jpg',
      content_hash: HASH,
      status: 'PENDING',
    };
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const env = mockEnv({ evidence: existing });
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ evidence_id: 'ev-existing', entity_type: 'FARMER', entity_id: 'farmer-other', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: HASH }),
        headers: { 'Content-Type': 'application/json' },
      }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_id_conflict' });
    expect(env._rows.some(row => row.sql?.startsWith('INSERT INTO evidence'))).toBe(false);
  });

  it('rejects reuse of an organization evidence hash under a different evidence ID', async () => {
    const existing = {
      evidence_id: 'ev-existing',
      organization_id: 'org-1',
      project_id: 'project-1',
      entity_type: 'FARMER',
      entity_id: 'farmer-1',
      evidence_type: 'PHOTO',
      storage_key: 'evidence/org-1/project-1/ev-existing/photo.jpg',
      content_hash: HASH,
      status: 'PENDING',
    };
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const env = mockEnv({ evidence: existing });
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ evidence_id: 'ev-new', entity_type: 'FARMER', entity_id: 'farmer-1', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: HASH }),
        headers: { 'Content-Type': 'application/json' },
      }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_content_conflict' });
    expect(env._rows.some(row => row.sql?.startsWith('INSERT INTO evidence'))).toBe(false);
  });

  it('requires a SHA-256 evidence hash', async () => {
    const url = new URL('https://worker.test/api/v1/evidence?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ entity_type: 'FARMER', entity_id: 'farmer-1', evidence_type: 'PHOTO', storage_key: 'photo.jpg', content_hash: 'not-a-sha256' }),
        headers: { 'Content-Type': 'application/json' },
      }),
      mockEnv(),
      context,
      url,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid_content_hash' });
  });
});

describe('evidence upload', () => {
  it('requires an explicit content length before writing to R2', async () => {
    const evidence = { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-1/photo.jpg', content_hash: HASH, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-1/upload?project_id=project-1');
    const env = mockEnv({ evidence });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body: 'image-bytes', headers: { 'Content-Type': 'image/jpeg' } }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(411);
    expect(await response.json()).toEqual({ error: 'content_length_required' });
    expect(env._rows).toHaveLength(0);
  });

  it('rejects uploads larger than the evidence limit without touching storage', async () => {
    const evidence = { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-1/photo.jpg', content_hash: HASH, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-1/upload?project_id=project-1');
    let putCalled = false;
    const env = mockEnv({ evidence, upload: { async put() { putCalled = true; } } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body: 'x', headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(26 * 1024 * 1024) } }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(413);
    expect(putCalled).toBe(false);
  });

  it('rejects a body whose SHA-256 does not match metadata before storage write', async () => {
    const evidence = { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-1/photo.jpg', content_hash: HASH, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-1/upload?project_id=project-1');
    let putCalled = false;
    const env = mockEnv({ evidence, upload: { async put() { putCalled = true; } } });
    const body = 'image-bytes';
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body, headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(new TextEncoder().encode(body).byteLength) } }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'content_hash_mismatch' });
    expect(putCalled).toBe(false);
  });



  it('recovers an orphaned R2 object from a prior database failure without overwriting it', async () => {
    const body = 'retryable evidence bytes';
    const bytes = new TextEncoder().encode(body);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const contentHash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const evidence = { evidence_id: 'ev-retry', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-retry/photo.jpg', content_hash: contentHash, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-retry/upload?project_id=project-1');
    let putCalled = false;
    const env = mockEnv({
      evidence,
      upload: {
        async put() { putCalled = true; return null; },
        async get() {
          return {
            size: bytes.byteLength,
            etag: 'orphan-etag',
            customMetadata: { evidenceId: 'ev-retry', organizationId: 'org-1', projectId: 'project-1', contentHash },
            async arrayBuffer() { return bytes.buffer; },
          };
        },
      },
    });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body, headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(bytes.byteLength) } }),
      env,
      context,
      url,
    );
    expect(putCalled).toBe(true);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ evidence_id: 'ev-retry', etag: 'orphan-etag', content_hash: contentHash });
    expect(env._rows.some(row => row.sql.startsWith('UPDATE evidence SET content_type'))).toBe(true);
  });

  it('does not adopt an existing R2 object with mismatched provenance', async () => {
    const body = 'retryable evidence bytes';
    const bytes = new TextEncoder().encode(body);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const contentHash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const evidence = { evidence_id: 'ev-mismatch', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-mismatch/photo.jpg', content_hash: contentHash, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-mismatch/upload?project_id=project-1');
    const env = mockEnv({
      evidence,
      upload: {
        async put() { return null; },
        async get() {
          return {
            size: bytes.byteLength,
            customMetadata: { evidenceId: 'another-evidence', organizationId: 'org-1', projectId: 'project-1', contentHash },
            async arrayBuffer() { return bytes.buffer; },
          };
        },
      },
    });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body, headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(bytes.byteLength) } }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_object_mismatch' });
    expect(env._rows.some(row => row.sql.startsWith('UPDATE evidence SET content_type'))).toBe(false);
  });

  it('does not report upload success when the pending-state database update loses a race', async () => {
    const body = 'valid evidence bytes';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
    const contentHash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const evidence = { evidence_id: 'ev-race', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-race/photo.jpg', content_hash: contentHash, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-race/upload?project_id=project-1');
    let putCalled = false;
    const env = mockEnv({ evidence, updateChanges: 0, upload: { async put() { putCalled = true; return { etag: 'etag-1' }; } } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body, headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(new TextEncoder().encode(body).byteLength) } }),
      env,
      context,
      url,
    );
    expect(putCalled).toBe(true);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_upload_conflict' });
    expect(env._rows.some(row => row.sql.startsWith('INSERT INTO audit_log'))).toBe(false);
  });

  it('rejects a second upload after the first binary upload has committed', async () => {
    const evidence = { evidence_id: 'ev-uploaded', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-uploaded/photo.jpg', content_hash: HASH, status: 'PENDING', uploaded_at: '2026-12-01T00:00:00.000Z' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-uploaded/upload?project_id=project-1');
    let putCalled = false;
    const env = mockEnv({ evidence, upload: { async put() { putCalled = true; } } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body: 'x', headers: { 'Content-Type': 'image/jpeg', 'Content-Length': '1' } }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_already_uploaded' });
    expect(putCalled).toBe(false);
    expect(env._rows.some(row => row.sql.startsWith('UPDATE evidence SET content_type'))).toBe(false);
  });

  it('locks uploads after review status changes', async () => {
    const evidence = { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-1/photo.jpg', content_hash: HASH, status: 'VERIFIED' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-1/upload?project_id=project-1');
    let putCalled = false;
    const env = mockEnv({ evidence, upload: { async put() { putCalled = true; } } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', body: 'x', headers: { 'Content-Type': 'image/jpeg', 'Content-Length': '1' } }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(putCalled).toBe(false);
  });
});

describe('evidence download', () => {
  it('rejects an R2 object whose provenance metadata does not match the DB record', async () => {
    const evidence = { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-1/photo.jpg', content_hash: HASH, status: 'PENDING' };
    const url = new URL('https://worker.test/api/v1/evidence/ev-1/download?project_id=project-1');
    const env = mockEnv({ evidence, upload: { async put() {}, async get() { return { customMetadata: { evidenceId: 'ev-wrong', organizationId: 'org-1', projectId: 'project-1', contentHash: HASH }, writeHttpMetadata() {}, httpEtag: 'etag-1', body: 'x' }; } } });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'GET' }), env, context, url);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'object_metadata_mismatch' });
  });
});


describe('evidence review authorization', () => {
  const pendingEvidence = { evidence_id: 'ev-review', status: 'PENDING', uploaded_at: '2026-12-01T00:00:00.000Z' };



  it('does not allow evidence review before its binary upload is committed', async () => {
    const url = new URL('https://worker.test/api/v1/evidence/ev-review?project_id=project-1');
    const env = mockEnv({ evidence: { evidence_id: 'ev-review', status: 'PENDING', uploaded_at: null }, memberRole: 'REVIEWER' });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'VERIFIED' }) }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_not_uploaded' });
    expect(env._rows.some(row => row.sql.startsWith('UPDATE evidence SET status'))).toBe(false);
  });

  it('denies field agents evidence status review even when the account role differs', async () => {
    const url = new URL('https://worker.test/api/v1/evidence/ev-review?project_id=project-1');
    const env = mockEnv({ evidence: pendingEvidence, memberRole: 'FIELD_AGENT' });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'VERIFIED' }) }),
      env,
      { ...context, role: 'MANAGER' },
      url,
    );
    expect(response.status).toBe(403);
    expect(env._rows.some(row => row.sql.startsWith('UPDATE evidence SET status'))).toBe(false);
  });



  it('rejects a concurrent evidence status transition when the pending-state compare-and-set loses', async () => {
    const url = new URL('https://worker.test/api/v1/evidence/ev-review?project_id=project-1');
    const env = mockEnv({ evidence: { evidence_id: 'ev-review', status: 'PENDING', uploaded_at: '2026-12-01T00:00:00.000Z' }, updateChanges: 0 });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'VERIFIED' }) }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_status_conflict' });
    expect(env._rows.some(row => row.sql.startsWith('INSERT INTO audit_log'))).toBe(false);
  });

  it('does not reject evidence already referenced by a survey photo manifest', async () => {
    const url = new URL('https://worker.test/api/v1/evidence/ev-review?project_id=project-1');
    const env = mockEnv({
      evidence: pendingEvidence,
      memberRole: 'REVIEWER',
      // The guarded UPDATE returns zero rows because a survey manifest now
      // references this evidence. This models the D1 predicate losing.
      updateChanges: 0,
    });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'REJECTED' }) }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'evidence_status_conflict' });
    const update = env._rows.find(row => row.sql.startsWith('UPDATE evidence SET status'));
    expect(update.sql).toContain('json_each(');
    expect(update.sql).toContain("json_extract(manifest_item.value, '$.evidence_id')");
    expect(update.args).toEqual(['REJECTED', expect.any(String), 'ev-review', 'org-1', 'project-1', 'REJECTED']);
    expect(env._rows.some(row => row.sql.startsWith('INSERT INTO audit_log'))).toBe(false);
  });

  it('allows project reviewers to review evidence', async () => {
    const url = new URL('https://worker.test/api/v1/evidence/ev-review?project_id=project-1');
    const env = mockEnv({ evidence: pendingEvidence, memberRole: 'REVIEWER' });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'VERIFIED' }) }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ evidence_id: 'ev-review', status: 'VERIFIED' });
    expect(env._rows.some(row => row.sql.startsWith('UPDATE evidence SET status'))).toBe(true);
  });



  it('scopes conflict detail reads to the authenticated organization and project', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflict: { conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1', resolution_status: 'OPEN' } });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'GET' }), env, context, url);
    expect(response.status).toBe(200);
    const lookup = env._rows.find(row => row.sql.includes('FROM conflicts') && row.sql.includes('conflict_id = ?'));
    expect(lookup.sql).toContain('organization_id = ? AND project_id = ?');
    expect(lookup.args).toEqual(['conflict-1', 'org-1', 'project-1']);
  });

  it('scopes conflict lists to the authenticated organization, project, and requested status', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts?project_id=project-1&status=OPEN');
    const env = mockEnv();
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'GET' }), env, context, url);
    expect(response.status).toBe(200);
    const lookup = env._rows.find(row => row.sql.includes('FROM conflicts') && row.sql.includes('resolution_status = ?'));
    expect(lookup.sql).toContain('organization_id = ? AND project_id = ?');
    expect(lookup.args).toEqual(['org-1', 'project-1', 'OPEN']);
  });

  it('applies an incoming farmer snapshot with a version CAS and atomic event, conflict, and audit transitions', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const conflict = {
      conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'FARMER', entity_id: 'farmer-1', incoming_event_id: 'event-1',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify({ farmer_id: 'farmer-1', version: 3, first_name: 'Incoming', last_name: 'Farmer', village_name: 'Village', organization_id: 'attacker-org', qr_code_hash: 'attacker-hash', credit_score: 999 }),
    };
    const env = mockEnv({ conflict, farmerRow: { farmer_id: 'farmer-1', version: 2, first_name: 'Current', last_name: 'Farmer', village_name: 'Village', deleted_at: null } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }),
      env, context, url,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ conflict_id: 'conflict-1', resolution_status: 'APPLIED', entity_id: 'farmer-1', version: 3 });
    const writes = env._rows.filter(row => row.batch);
    expect(writes).toHaveLength(4);
    expect(writes[0].sql).toContain("version = ?");
    expect(writes[0].sql).toContain("c.resolution_status = 'OPEN'");
    expect(writes[0].sql).toContain("e.status = 'CONFLICT'");
    expect(writes[0].sql).toContain("e.entity_type = 'FARMER'");
    expect(writes[0].sql).toContain("e.entity_id = c.entity_id");
    expect(writes[1].sql).toContain("status = 'APPLIED'");
    expect(writes[1].sql).toContain("entity_id = ?");
    expect(writes[2].sql).toContain("entity_type = 'FARMER'");
    expect(writes[3].sql).toContain("entity_id = ?");
    expect(writes[2].sql).toContain("resolution_status = 'APPLIED'");
    expect(writes[3].sql).toContain("CONFLICT_INCOMING_APPLIED");
    expect(writes[0].args).not.toContain('attacker-org');
    expect(writes[0].args).not.toContain('attacker-hash');
    expect(writes[0].args).not.toContain(999);
  });

  it('applies an incoming plot snapshot using validated geometry, an active farmer, and server-derived area and risk', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-plot?project_id=project-1');
    const geojson = { type: 'Polygon', coordinates: [[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]]] };
    const conflict = {
      conflict_id: 'conflict-plot', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'PLOT', entity_id: 'plot-1', incoming_event_id: 'event-plot',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify({
        plot_id: 'plot-1', version: 3, farmer_id: 'farmer-1', geometry_type: 'Polygon',
        geojson_data: JSON.stringify(geojson), area_hectares: 9999, eudr_deforestation_risk: 'FAIL',
        plot_name: 'Incoming plot', primary_crop: 'Coffee', organization_id: 'attacker-org',
      }),
    };
    const env = mockEnv({ conflict, plotRow: { plot_id: 'plot-1', farmer_id: 'farmer-1', version: 2, geometry_type: 'Polygon', geojson_data: JSON.stringify(geojson), area_hectares: 1.2, eudr_deforestation_risk: 'PASS' } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }),
      env, context, url,
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toMatchObject({ conflict_id: 'conflict-plot', resolution_status: 'APPLIED', entity_type: 'PLOT', entity_id: 'plot-1', version: 3 });
    expect(result.area_hectares).toBeGreaterThan(1);
    expect(result.area_hectares).toBeLessThan(2);
    const writes = env._rows.filter(row => row.batch);
    expect(writes).toHaveLength(4);
    expect(writes[0].sql).toContain("c.entity_type = 'PLOT'");
    expect(writes[0].sql).toContain("e.entity_type = 'PLOT'");
    expect(writes[0].sql).toContain("e.entity_id = c.entity_id");
    expect(writes[1].sql).toContain("entity_type = 'PLOT'");
    expect(writes[2].sql).toContain("entity_type = 'PLOT'");
    expect(writes[3].sql).toContain("CONFLICT_INCOMING_APPLIED");
    expect(writes[0].args).not.toContain(9999);
    expect(writes[0].args).not.toContain('FAIL');
    expect(writes[0].args).not.toContain('attacker-org');
    expect(writes[0].args).toContain('WARNING');
    expect(env._rows.some(row => row.sql.includes('FROM farmers') && row.sql.includes('deleted_at IS NULL'))).toBe(true);
  });

  it('rejects a plot conflict when its farmer reference is no longer active', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-plot?project_id=project-1');
    const conflict = {
      conflict_id: 'conflict-plot', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'PLOT', entity_id: 'plot-1', incoming_event_id: 'event-plot',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify({ plot_id: 'plot-1', version: 3, farmer_id: 'farmer-deleted', geometry_type: 'Polygon', geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [[[0,0],[0.01,0],[0.01,0.01],[0,0.01],[0,0]]] }) }),
    };
    const env = mockEnv({ conflict, activeFarmerExists: false });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'farmer_not_found' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects a stale plot conflict when the live server version has advanced', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-plot?project_id=project-1');
    const geojson = { type: 'Polygon', coordinates: [[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]] };
    const conflict = {
      conflict_id: 'conflict-plot', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'PLOT', entity_id: 'plot-1', incoming_event_id: 'event-plot',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify({ plot_id: 'plot-1', version: 3, farmer_id: 'farmer-1', geometry_type: 'Polygon', geojson_data: JSON.stringify(geojson) }),
    };
    const env = mockEnv({ conflict, plotRow: { plot_id: 'plot-1', farmer_id: 'farmer-1', version: 4, geometry_type: 'Polygon', geojson_data: JSON.stringify(geojson), area_hectares: 1.2 } });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'version_conflict', current_version: 4 });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('returns a conflict when applying a plot snapshot violates a unique field constraint', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-plot?project_id=project-1');
    const geojson = { type: 'Polygon', coordinates: [[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]] };
    const conflict = {
      conflict_id: 'conflict-plot', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'PLOT', entity_id: 'plot-1', incoming_event_id: 'event-plot',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify({ plot_id: 'plot-1', version: 3, farmer_id: 'farmer-1', geometry_type: 'Polygon', geojson_data: JSON.stringify(geojson), plot_code: 'DUPLICATE' }),
    };
    const env = mockEnv({ conflict, batchError: new Error('UNIQUE constraint failed: plots.plot_code') });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'plot_field_conflict' });
  });

  it('rejects malformed plot geometry and area spoofing before any conflict mutation', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-plot?project_id=project-1');
    const conflict = {
      conflict_id: 'conflict-plot', organization_id: 'org-1', project_id: 'project-1',
      entity_type: 'PLOT', entity_id: 'plot-1', incoming_event_id: 'event-plot',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify({ plot_id: 'plot-1', version: 3, farmer_id: 'farmer-1', geometry_type: 'Polygon', geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [[[0,0],[1,1],[1,0],[0,1],[0,0]]] }), area_hectares: 1000 }),
    };
    const env = mockEnv({ conflict });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: 'self_intersecting_polygon' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('rejects farmer incoming apply when the live server version has advanced', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const conflict = { conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1', entity_type: 'FARMER', entity_id: 'farmer-1', incoming_event_id: 'event-1', current_version: 2, incoming_version: 3, resolution_status: 'OPEN', incoming_payload_json: JSON.stringify({ farmer_id: 'farmer-1', version: 3, first_name: 'Incoming', last_name: 'Farmer', village_name: 'Village' }) };
    const env = mockEnv({ conflict, farmerRow: { farmer_id: 'farmer-1', version: 4, first_name: 'Newer', last_name: 'Farmer', village_name: 'Village', deleted_at: null } });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'version_conflict', current_version: 4 });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it('does not apply incoming snapshots for unsupported entity types', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflict: { conflict_id: 'conflict-1', resolution_status: 'OPEN', entity_type: 'UNKNOWN' } });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'APPLY_INCOMING' }) }), env, context, url);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'entity_apply_not_supported', entity_type: 'UNKNOWN' });
    expect(env._rows.some(row => row.batch)).toBe(false);
  });

  it.each(['ACCEPTED', 'MERGED'])('does not close a conflict for unsupported %s review labels', async status => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflict: { conflict_id: 'conflict-1', resolution_status: 'OPEN' } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resolution_status: status }) }),
      env, context, url,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'resolution_action_not_supported' });
    expect(env._rows.some(row => row.sql.startsWith('UPDATE conflicts SET'))).toBe(false);
    expect(env._rows.some(row => row.sql.startsWith('UPDATE sync_events SET'))).toBe(false);
  });

  it('does not attempt a second write when the conflict is already resolved', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflict: { conflict_id: 'conflict-1', resolution_status: 'ACCEPTED' } });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resolution_status: 'REJECTED' }) }),
      env, context, url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'already_resolved', resolution_status: 'ACCEPTED' });
    expect(env._rows.some(row => row.sql.startsWith('UPDATE conflicts SET'))).toBe(false);
  });

  it('rejects a concurrent conflict resolution when the open-state compare-and-set loses', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflict: { conflict_id: 'conflict-1', resolution_status: 'OPEN' }, updateChanges: 0 });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resolution_status: 'REJECTED' }) }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'conflict_already_resolved' });
    expect(env._rows.some(row => row.sql.startsWith('INSERT INTO audit_log'))).toBe(false);
  });

  it('rejects the incoming sync event atomically without changing the operational entity', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({
      conflict: {
        conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1',
        resolution_status: 'OPEN', incoming_event_id: 'event-1', entity_type: 'FARMER', entity_id: 'farmer-1',
      },
    });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Device-ID': 'device-1' }, body: JSON.stringify({ resolution_status: 'REJECTED' }) }),
      env, context, url,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ conflict_id: 'conflict-1', resolution_status: 'REJECTED' });
    const conflictUpdate = env._rows.find(row => row.sql.startsWith('UPDATE conflicts SET'));
    const eventUpdate = env._rows.find(row => row.sql.startsWith("UPDATE sync_events SET status = 'REJECTED'"));
    const audit = env._rows.find(row => row.sql.startsWith('INSERT INTO audit_log'));
    expect(conflictUpdate.sql).toContain('EXISTS (SELECT 1 FROM sync_events');
    expect(eventUpdate.args).toContain('event-1');
    expect(eventUpdate.sql).toContain("status = 'CONFLICT'");
    expect(audit.sql).toContain('WHERE changes() = 1');
    expect(env._rows.filter(row => row.batch).map(row => row.sql)).toHaveLength(3);
    expect(env._rows.some(row => /UPDATE (farmers|plots|surveys)/.test(row.sql))).toBe(false);
  });

  it('denies field agents conflict resolution', async () => {
    const url = new URL('https://worker.test/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ memberRole: 'FIELD_AGENT' });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resolution_status: 'REJECTED' }) }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(403);
    expect(env._rows.some(row => row.sql.startsWith('UPDATE conflicts SET'))).toBe(false);
  });
});


describe('audit endpoint authorization', () => {
  it.each(['FIELD_AGENT', 'REVIEWER', 'VIEWER'])('denies %s before querying audit records', async memberRole => {
    const url = new URL('https://worker.test/api/v1/audit?project_id=project-1');
    const env = mockEnv({ memberRole });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'GET' }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(403);
    expect(env._rows.some(row => row.sql.includes('FROM audit_log'))).toBe(false);
  });

  it('allows a project manager to read audit records', async () => {
    const url = new URL('https://worker.test/api/v1/audit?project_id=project-1');
    const env = mockEnv({ memberRole: 'MANAGER' });
    const response = await handleEvidenceConflictApi(
      new Request(url, { method: 'GET' }),
      env,
      context,
      url,
    );
    expect(response.status).toBe(200);
    expect(env._rows.some(row => row.sql.includes('FROM audit_log'))).toBe(true);
  });
});


describe('evidence content safety', () => {
  it('rejects active HTML and SVG content types before storing the body', async () => {
    for (const contentType of ['text/html', 'image/svg+xml', 'application/xhtml+xml']) {
      const evidence = { evidence_id: 'ev-active', organization_id: 'org-1', project_id: 'project-1', storage_key: 'evidence/org-1/project-1/ev-active/file', content_hash: HASH, status: 'PENDING' };
      const url = new URL('https://worker.test/api/v1/evidence/ev-active/upload?project_id=project-1');
      let putCalled = false;
      const env = mockEnv({ evidence, upload: { async put() { putCalled = true; } } });
      const response = await handleEvidenceConflictApi(
        new Request(url, { method: 'PUT', body: '<script>alert(1)</script>', headers: { 'Content-Type': contentType, 'Content-Length': '25' } }),
        env, context, url,
      );
      expect(response.status).toBe(415);
      expect(await response.json()).toEqual({ error: 'unsupported_content_type' });
      expect(putCalled).toBe(false);
    }
  });

  it('serves evidence only as a nosniff attachment with a safe content type', async () => {
    const evidence = {
      evidence_id: 'ev-download', organization_id: 'org-1', project_id: 'project-1',
      storage_key: 'evidence/org-1/project-1/ev-download/file', content_hash: HASH,
      content_type: 'image/svg+xml', status: 'PENDING',
    };
    const url = new URL('https://worker.test/api/v1/evidence/ev-download/download?project_id=project-1');
    const env = mockEnv({
      evidence,
      upload: { async put() {}, async get() {
        return {
          customMetadata: { evidenceId: 'ev-download', organizationId: 'org-1', projectId: 'project-1', contentHash: HASH },
          httpEtag: 'etag-safe', body: 'evidence-bytes',
          writeHttpMetadata(headers) { headers.set('Content-Type', 'image/svg+xml'); },
        };
      } },
    });
    const response = await handleEvidenceConflictApi(new Request(url, { method: 'GET' }), env, context, url);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(response.headers.get('Content-Disposition')).toContain('attachment;');
    expect(response.headers.get('Content-Disposition')).toContain('evidence-ev-download.bin');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });
});
