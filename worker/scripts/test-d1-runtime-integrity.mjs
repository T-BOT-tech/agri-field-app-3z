import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { EVIDENCE_REJECTION_MANIFEST_GUARD_SQL } from "../lib/evidence-review-sql.js";
import { buildSurveyConflictBatch } from "../lib/survey-conflict-batch.js";

// Runs against Miniflare's D1 binding implementation (workerd), never remote D1.
const mf = new Miniflare({
  modules: true,
  script: "export default { fetch() { return new Response('ok'); } }",
  d1Databases: { DB: "integrity-runtime-test" },
  compatibilityDate: "2025-01-01",
});

try {
  const db = await mf.getD1Database("DB");
  await db.prepare(`CREATE TABLE evidence (
    evidence_id TEXT PRIMARY KEY, organization_id TEXT NOT NULL,
    project_id TEXT NOT NULL, status TEXT NOT NULL, updated_at TEXT,
    entity_type TEXT, entity_id TEXT, evidence_type TEXT, content_hash TEXT,
    content_type TEXT, uploaded_at TEXT
  )`).run();
  await db.prepare(`CREATE TABLE surveys (
    survey_id TEXT PRIMARY KEY, organization_id TEXT NOT NULL,
    project_id TEXT NOT NULL, photo_manifest_json TEXT,
    version INTEGER NOT NULL DEFAULT 1, farmer_id TEXT, updated_by TEXT,
    updated_at TEXT, sync_status TEXT
  )`).run();
  await db.prepare(`CREATE TABLE sync_events (
    sync_event_id TEXT PRIMARY KEY, status TEXT NOT NULL,
    organization_id TEXT, project_id TEXT, entity_type TEXT, entity_id TEXT,
    applied_at TEXT, error_json TEXT
  )`).run();
  await db.prepare(`CREATE TABLE conflicts (
    conflict_id TEXT PRIMARY KEY, resolution_status TEXT NOT NULL,
    organization_id TEXT, project_id TEXT, entity_type TEXT, entity_id TEXT,
    incoming_event_id TEXT, resolved_by TEXT, resolved_at TEXT
  )`).run();
  await db.prepare(`CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY, entity_type TEXT, entity_id TEXT, action TEXT,
    actor_id TEXT, organization_id TEXT, project_id TEXT, device_id TEXT, detail_json TEXT
  )`).run();

  const rejectionSql = `
    UPDATE evidence SET status = ?, updated_at = ?
    WHERE evidence_id = ? AND organization_id = ? AND project_id = ? AND status = 'PENDING'
    ${EVIDENCE_REJECTION_MANIFEST_GUARD_SQL}
  `;


  await db.prepare("INSERT INTO evidence (evidence_id, organization_id, project_id, status, updated_at) VALUES (?, ?, ?, 'PENDING', NULL)")
    .bind("ev-1", "org-1", "project-1").run();
  await db.prepare("INSERT INTO surveys (survey_id, organization_id, project_id, photo_manifest_json) VALUES (?, ?, ?, ?)")
    .bind("survey-1", "org-1", "project-1", JSON.stringify({ version: 1, items: [{ evidence_id: "ev-1" }] })).run();

  const blocked = await db.prepare(rejectionSql)
    .bind("REJECTED", "2026-12-02T00:00:00.000Z", "ev-1", "org-1", "project-1", "REJECTED").run();
  assert.equal(blocked.meta.changes, 0, "a committed survey manifest must block later evidence rejection");

  await db.prepare("DELETE FROM surveys WHERE survey_id = ?").bind("survey-1").run();
  const rejected = await db.prepare(rejectionSql)
    .bind("REJECTED", "2026-12-02T00:00:00.000Z", "ev-1", "org-1", "project-1", "REJECTED").run();
  assert.equal(rejected.meta.changes, 1, "evidence can be rejected before any manifest references it");

  await db.prepare("INSERT INTO sync_events (sync_event_id, status) VALUES ('event-1', 'CONFLICT')").run();
  await db.prepare("INSERT INTO conflicts (conflict_id, resolution_status) VALUES ('conflict-1', 'OPEN')").run();
  await db.prepare(`CREATE TRIGGER fail_audit BEFORE INSERT ON audit_log
    BEGIN SELECT RAISE(ABORT, 'injected audit failure'); END`).run();
  await assert.rejects(db.batch([
    db.prepare("UPDATE evidence SET updated_at = 'changed' WHERE evidence_id = 'ev-1'"),
    db.prepare("UPDATE sync_events SET status = 'APPLIED' WHERE sync_event_id = 'event-1'"),
    db.prepare("UPDATE conflicts SET resolution_status = 'APPLIED' WHERE conflict_id = 'conflict-1'"),
    db.prepare("INSERT INTO audit_log(action) VALUES ('CONFLICT_APPLIED')"),
  ]), /injected audit failure/);

  const [evidence, event, conflict, audit] = await Promise.all([
    db.prepare("SELECT updated_at FROM evidence WHERE evidence_id = 'ev-1'").first(),
    db.prepare("SELECT status FROM sync_events WHERE sync_event_id = 'event-1'").first(),
    db.prepare("SELECT resolution_status FROM conflicts WHERE conflict_id = 'conflict-1'").first(),
    db.prepare("SELECT COUNT(*) AS count FROM audit_log").first(),
  ]);
  assert.equal(evidence.updated_at, "2026-12-02T00:00:00.000Z", "failed D1 batch must roll back prior evidence mutation");
  assert.equal(event.status, "CONFLICT", "failed D1 batch must roll back event transition");
  assert.equal(conflict.resolution_status, "OPEN", "failed D1 batch must roll back conflict transition");
  assert.equal(audit.count, 0, "failed D1 batch must not leave an audit row");

  console.log("PASS: Miniflare D1 JSON1 evidence-manifest rejection guard");
  console.log("PASS: Miniflare D1 batch rollback on audit failure");

  await db.prepare("DROP TRIGGER fail_audit").run();
  const batchContext = { userId: "user-1", organizationId: "org-1" };
  const batchConflict = { entity_id: "survey-batch-1", incoming_event_id: "event-batch-1" };
  await db.prepare("INSERT INTO surveys (survey_id, organization_id, project_id, version, farmer_id) VALUES ('survey-batch-1', 'org-1', 'project-1', 1, 'farmer-old')").run();
  await db.prepare("INSERT INTO sync_events (sync_event_id, status, organization_id, project_id, entity_type, entity_id) VALUES ('event-batch-1', 'CONFLICT', 'org-1', 'project-1', 'SURVEY', 'survey-batch-1')").run();
  await db.prepare("INSERT INTO conflicts (conflict_id, resolution_status, organization_id, project_id, entity_type, entity_id, incoming_event_id) VALUES ('conflict-batch-1', 'OPEN', 'org-1', 'project-1', 'SURVEY', 'survey-batch-1', 'event-batch-1')").run();
  const productionBatch = buildSurveyConflictBatch(db, {
    fields: ["farmer_id"], incoming: { farmer_id: "farmer-new" },
    context: batchContext, projectId: "project-1", now: "2026-12-02T01:00:00.000Z",
    nextVersion: 2, conflict: batchConflict, conflictId: "conflict-batch-1",
    expectedVersion: 1, evidenceGuards: [],
    request: { headers: { get: () => "device-1" } },
  });
  const applied = await db.batch(productionBatch);
  assert.equal(applied.length, 4);
  const [surveyAfter, eventAfter, conflictAfter, auditAfter] = await Promise.all([
    db.prepare("SELECT farmer_id, version, sync_status FROM surveys WHERE survey_id = 'survey-batch-1'").first(),
    db.prepare("SELECT status FROM sync_events WHERE sync_event_id = 'event-batch-1'").first(),
    db.prepare("SELECT resolution_status FROM conflicts WHERE conflict_id = 'conflict-batch-1'").first(),
    db.prepare("SELECT COUNT(*) AS count FROM audit_log WHERE entity_id = 'survey-batch-1'").first(),
  ]);
  assert.deepEqual(surveyAfter, { farmer_id: "farmer-new", version: 2, sync_status: "SYNCED" });
  assert.equal(eventAfter.status, "APPLIED");
  assert.equal(conflictAfter.resolution_status, "APPLIED");
  assert.equal(auditAfter.count, 1);
  console.log("PASS: Miniflare D1 executes the production four-statement survey conflict batch");

  // Inject failure at the final audit write in the exact production batch.
  await db.prepare("INSERT INTO surveys (survey_id, organization_id, project_id, version, farmer_id) VALUES ('survey-rollback-1', 'org-1', 'project-1', 7, 'farmer-before')").run();
  await db.prepare("INSERT INTO sync_events (sync_event_id, status, organization_id, project_id, entity_type, entity_id) VALUES ('event-rollback-1', 'CONFLICT', 'org-1', 'project-1', 'SURVEY', 'survey-rollback-1')").run();
  await db.prepare("INSERT INTO conflicts (conflict_id, resolution_status, organization_id, project_id, entity_type, entity_id, incoming_event_id) VALUES ('conflict-rollback-1', 'OPEN', 'org-1', 'project-1', 'SURVEY', 'survey-rollback-1', 'event-rollback-1')").run();
  const rollbackBatch = buildSurveyConflictBatch(db, {
    fields: ["farmer_id"], incoming: { farmer_id: "farmer-must-not-commit" },
    context: batchContext, projectId: "project-1", now: "2026-12-02T02:00:00.000Z",
    nextVersion: 8, conflict: { entity_id: "survey-rollback-1", incoming_event_id: "event-rollback-1" },
    conflictId: "conflict-rollback-1", expectedVersion: 7, evidenceGuards: [],
    request: { headers: { get: () => "device-1" } },
  });
  await db.prepare(`CREATE TRIGGER fail_production_audit BEFORE INSERT ON audit_log
    WHEN NEW.entity_id = 'survey-rollback-1'
    BEGIN SELECT RAISE(ABORT, 'injected production audit failure'); END`).run();
  await assert.rejects(db.batch(rollbackBatch), /injected production audit failure/);
  const [rollbackSurvey, rollbackEvent, rollbackConflict, rollbackAudit] = await Promise.all([
    db.prepare("SELECT farmer_id, version, sync_status FROM surveys WHERE survey_id = 'survey-rollback-1'").first(),
    db.prepare("SELECT status FROM sync_events WHERE sync_event_id = 'event-rollback-1'").first(),
    db.prepare("SELECT resolution_status FROM conflicts WHERE conflict_id = 'conflict-rollback-1'").first(),
    db.prepare("SELECT COUNT(*) AS count FROM audit_log WHERE entity_id = 'survey-rollback-1'").first(),
  ]);
  assert.deepEqual(rollbackSurvey, { farmer_id: "farmer-before", version: 7, sync_status: null });
  assert.equal(rollbackEvent.status, "CONFLICT");
  assert.equal(rollbackConflict.resolution_status, "OPEN");
  assert.equal(rollbackAudit.count, 0);
  console.log("PASS: Miniflare D1 rolls back the exact production survey conflict batch on audit failure");

  // If evidence rejection wins first, the exact production survey batch must
  // fail its evidence EXISTS guard and leave every dependent state unchanged.
  await db.prepare("INSERT INTO evidence (evidence_id, organization_id, project_id, status, entity_type, entity_id, evidence_type, content_hash, content_type, uploaded_at) VALUES ('ev-guard-1', 'org-1', 'project-1', 'REJECTED', 'SURVEY', 'survey-guard-1', 'PHOTO', 'hash-guard-1', 'image/jpeg', '2026-12-02T02:30:00.000Z')").run();
  await db.prepare("INSERT INTO surveys (survey_id, organization_id, project_id, version, farmer_id, photo_manifest_json) VALUES ('survey-guard-1', 'org-1', 'project-1', 3, 'farmer-before', '{\"version\":1,\"items\":[{\"evidence_id\":\"ev-guard-1\",\"sha256\":\"hash-guard-1\"}]}')").run();
  await db.prepare("INSERT INTO sync_events (sync_event_id, status, organization_id, project_id, entity_type, entity_id) VALUES ('event-guard-1', 'CONFLICT', 'org-1', 'project-1', 'SURVEY', 'survey-guard-1')").run();
  await db.prepare("INSERT INTO conflicts (conflict_id, resolution_status, organization_id, project_id, entity_type, entity_id, incoming_event_id) VALUES ('conflict-guard-1', 'OPEN', 'org-1', 'project-1', 'SURVEY', 'survey-guard-1', 'event-guard-1')").run();
  const guardedBatch = buildSurveyConflictBatch(db, {
    fields: ["farmer_id"], incoming: { farmer_id: "farmer-incoming" },
    context: batchContext, projectId: "project-1", now: "2026-12-02T03:00:00.000Z",
    nextVersion: 4, conflict: { entity_id: "survey-guard-1", incoming_event_id: "event-guard-1" },
    conflictId: "conflict-guard-1", expectedVersion: 3,
    evidenceGuards: [{ evidence_id: "ev-guard-1", content_hash: "hash-guard-1" }],
    request: { headers: { get: () => "device-1" } },
  });
  const guardedResults = await db.batch(guardedBatch);
  assert.equal(guardedResults[0].meta.changes, 0, "a previously rejected photo must block survey conflict application");
  const [guardedSurvey, guardedEvent, guardedConflict, guardedAudit] = await Promise.all([
    db.prepare("SELECT farmer_id, version FROM surveys WHERE survey_id = 'survey-guard-1'").first(),
    db.prepare("SELECT status FROM sync_events WHERE sync_event_id = 'event-guard-1'").first(),
    db.prepare("SELECT resolution_status FROM conflicts WHERE conflict_id = 'conflict-guard-1'").first(),
    db.prepare("SELECT COUNT(*) AS count FROM audit_log WHERE entity_id = 'survey-guard-1'").first(),
  ]);
  assert.deepEqual(guardedSurvey, { farmer_id: "farmer-before", version: 3 });
  assert.equal(guardedEvent.status, "CONFLICT");
  assert.equal(guardedConflict.resolution_status, "OPEN");
  assert.equal(guardedAudit.count, 0);
  console.log("PASS: Miniflare D1 blocks the exact production survey batch when evidence rejection wins first");

} finally {
  await mf.dispose();
}
