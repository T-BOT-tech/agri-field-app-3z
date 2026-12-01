import assert from "node:assert/strict";
import { Miniflare } from "miniflare";

// Runs against Miniflare's D1 binding implementation (workerd), never remote D1.
const mf = new Miniflare({
  modules: true,
  script: "export default { fetch() { return new Response('ok'); } }",
  d1Databases: { DB: "integrity-runtime-test" },
  compatibilityDate: "2025-01-01",
});

try {
  const db = await mf.getD1Database("DB");
  await db.exec(`
    CREATE TABLE evidence (
      evidence_id TEXT PRIMARY KEY, organization_id TEXT NOT NULL,
      project_id TEXT NOT NULL, status TEXT NOT NULL, updated_at TEXT
    );
    CREATE TABLE surveys (
      survey_id TEXT PRIMARY KEY, organization_id TEXT NOT NULL,
      project_id TEXT NOT NULL, photo_manifest_json TEXT
    );
    CREATE TABLE sync_events (
      sync_event_id TEXT PRIMARY KEY, status TEXT NOT NULL
    );
    CREATE TABLE conflicts (
      conflict_id TEXT PRIMARY KEY, resolution_status TEXT NOT NULL
    );
    CREATE TABLE audit_log (id INTEGER PRIMARY KEY, action TEXT NOT NULL);
  `);

  const rejectionSql = `
    UPDATE evidence SET status = ?, updated_at = ?
    WHERE evidence_id = ? AND organization_id = ? AND project_id = ? AND status = 'PENDING'
      AND (? <> 'REJECTED' OR NOT EXISTS (
        SELECT 1 FROM surveys s,
          json_each(CASE WHEN json_valid(s.photo_manifest_json) THEN s.photo_manifest_json ELSE '{"items":[]}' END, '$.items') manifest_item
        WHERE s.organization_id = evidence.organization_id AND s.project_id = evidence.project_id
          AND json_extract(manifest_item.value, '$.evidence_id') = evidence.evidence_id
      ))
  `;

  await db.prepare("INSERT INTO evidence VALUES (?, ?, ?, 'PENDING', NULL)")
    .bind("ev-1", "org-1", "project-1").run();
  await db.prepare("INSERT INTO surveys VALUES (?, ?, ?, ?)")
    .bind("survey-1", "org-1", "project-1", JSON.stringify({ version: 1, items: [{ evidence_id: "ev-1" }] })).run();

  const blocked = await db.prepare(rejectionSql)
    .bind("REJECTED", "2026-12-02T00:00:00.000Z", "ev-1", "org-1", "project-1", "REJECTED").run();
  assert.equal(blocked.meta.changes, 0, "a committed survey manifest must block later evidence rejection");

  await db.prepare("DELETE FROM surveys WHERE survey_id = ?").bind("survey-1").run();
  const rejected = await db.prepare(rejectionSql)
    .bind("REJECTED", "2026-12-02T00:00:00.000Z", "ev-1", "org-1", "project-1", "REJECTED").run();
  assert.equal(rejected.meta.changes, 1, "evidence can be rejected before any manifest references it");

  await db.prepare("INSERT INTO sync_events VALUES ('event-1', 'CONFLICT')").run();
  await db.prepare("INSERT INTO conflicts VALUES ('conflict-1', 'OPEN')").run();
  await db.exec(`
    CREATE TRIGGER fail_audit BEFORE INSERT ON audit_log
    BEGIN SELECT RAISE(ABORT, 'injected audit failure'); END;
  `);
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
} finally {
  await mf.dispose();
}
