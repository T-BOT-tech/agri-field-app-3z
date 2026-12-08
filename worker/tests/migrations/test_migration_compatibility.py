"""SQLite compatibility tests for the D1 schema and migration paths.

These tests execute the checked-in SQL with SQLite, the engine underlying D1.
They do not contact Cloudflare or prove Wrangler's remote migration bookkeeping.
"""
from pathlib import Path
import sqlite3
import unittest

REPO_ROOT = Path(__file__).resolve().parents[3]
WORKER = REPO_ROOT / "worker"
MIGRATIONS = WORKER / "migrations"
FIXTURES = WORKER / "tests" / "migrations"


def run_sql(connection: sqlite3.Connection, path: Path) -> None:
    connection.executescript(path.read_text(encoding="utf-8"))


def columns(connection: sqlite3.Connection, table: str) -> set[str]:
    return {row[1] for row in connection.execute(f'PRAGMA table_info("{table}")')}


class D1MigrationCompatibilityTests(unittest.TestCase):
    def test_legacy_database_upgrades_through_migration_chain_and_preserves_rows(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, FIXTURES / "legacy_schema.sql")
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash)
               VALUES (?, ?, ?, ?, ?)""",
            ("farmer-legacy-1", "Aster", "Bekele", "Kebele 01", "qr-hash-1"),
        )
        db.execute(
            """INSERT INTO plots
               (plot_id, farmer_id, area_hectares, geometry_type, geojson_data)
               VALUES (?, ?, ?, ?, ?)""",
            ("plot-legacy-1", "farmer-legacy-1", 1.25, "Polygon", '{"type":"Polygon"}'),
        )
        db.execute(
            """INSERT INTO surveys
               (survey_id, plot_id, farmer_id, agent_id, schema_id, schema_version,
                survey_duration_seconds, form_data_json, merkle_proof_hash)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            ("survey-legacy-1", "plot-legacy-1", "farmer-legacy-1", "agent-1",
             "crop-survey", 1, 120, "{}", "proof-1"),
        )
        db.commit()

        run_sql(db, MIGRATIONS / "0001_platform_foundation.sql")
        run_sql(db, MIGRATIONS / "0002_evidence_storage_hardening.sql")
        run_sql(db, MIGRATIONS / "0003_sync_event_tenant_idempotency.sql")

        self.assertEqual(
            db.execute("SELECT first_name, last_name FROM farmers WHERE farmer_id = ?",
                       ("farmer-legacy-1",)).fetchone(),
            ("Aster", "Bekele"),
        )
        self.assertEqual(
            db.execute("SELECT area_hectares FROM plots WHERE plot_id = ?",
                       ("plot-legacy-1",)).fetchone(),
            (1.25,),
        )
        self.assertEqual(
            db.execute("SELECT merkle_proof_hash FROM surveys WHERE survey_id = ?",
                       ("survey-legacy-1",)).fetchone(),
            ("proof-1",),
        )

        # The migration plan intentionally does not guess tenant ownership.
        self.assertIsNone(
            db.execute("SELECT organization_id FROM farmers WHERE farmer_id = ?",
                       ("farmer-legacy-1",)).fetchone()[0]
        )
        self.assertEqual(
            db.execute("SELECT version FROM farmers WHERE farmer_id = ?",
                       ("farmer-legacy-1",)).fetchone()[0],
            1,
        )

        for table in ("organizations", "users", "projects", "project_members",
                      "sync_events", "conflicts", "evidence"):
            self.assertIn(table, {
                row[0] for row in db.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'table'"
                )
            })

        evidence_columns = columns(db, "evidence")
        self.assertTrue({"content_type", "content_length", "storage_etag", "uploaded_at"}
                        .issubset(evidence_columns))
        self.assertEqual(
            db.execute("PRAGMA foreign_keys").fetchone()[0],
            1,
        )
        db.close()

    def test_conflict_resolution_migration_adds_applied_and_preserves_existing_rows(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, FIXTURES / "legacy_schema.sql")
        run_sql(db, MIGRATIONS / "0001_platform_foundation.sql")
        run_sql(db, MIGRATIONS / "0002_evidence_storage_hardening.sql")
        run_sql(db, MIGRATIONS / "0003_sync_event_tenant_idempotency.sql")

        db.execute(
            """INSERT INTO conflicts
               (conflict_id, organization_id, project_id, entity_type, entity_id,
                incoming_event_id, current_version, incoming_version,
                current_payload_json, incoming_payload_json, resolution_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            ("conflict-existing", "org-1", "project-1", "FARM", "farm-1",
             "event-1", 2, 3, '{"farm_name":"Current"}',
             '{"farm_name":"Incoming"}', "OPEN"),
        )
        db.commit()

        run_sql(db, MIGRATIONS / "0006_applied_conflict_resolution.sql")
        preserved = db.execute(
            """SELECT organization_id, project_id, entity_type, entity_id,
                      incoming_event_id, current_version, incoming_version,
                      current_payload_json, incoming_payload_json, resolution_status
               FROM conflicts WHERE conflict_id = ?""",
            ("conflict-existing",),
        ).fetchone()
        self.assertEqual(
            preserved,
            ("org-1", "project-1", "FARM", "farm-1", "event-1", 2, 3,
             '{"farm_name":"Current"}', '{"farm_name":"Incoming"}', "OPEN"),
        )

        db.execute(
            "UPDATE conflicts SET resolution_status = 'APPLIED' WHERE conflict_id = ?",
            ("conflict-existing",),
        )
        self.assertEqual(
            db.execute("SELECT resolution_status FROM conflicts WHERE conflict_id = ?",
                       ("conflict-existing",)).fetchone()[0],
            "APPLIED",
        )
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute(
                "UPDATE conflicts SET resolution_status = 'INVALID' WHERE conflict_id = ?",
                ("conflict-existing",),
            )
        db.close()

    def test_sync_idempotency_is_unique_within_tenant_and_project_only(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, FIXTURES / "legacy_schema.sql")
        run_sql(db, MIGRATIONS / "0001_platform_foundation.sql")
        run_sql(db, MIGRATIONS / "0002_evidence_storage_hardening.sql")
        run_sql(db, MIGRATIONS / "0003_sync_event_tenant_idempotency.sql")

        base = ("sync_event_id, idempotency_key, organization_id, project_id, "
                "entity_type, entity_id, operation, payload_json")
        db.execute(
            f"INSERT INTO sync_events ({base}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            ("event-a", "shared-key", "org-a", "project-a", "FARMER", "farmer-a", "CREATE", "{}"),
        )
        db.execute(
            f"INSERT INTO sync_events ({base}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            ("event-b", "shared-key", "org-b", "project-b", "FARMER", "farmer-b", "CREATE", "{}"),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute(
                f"INSERT INTO sync_events ({base}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                ("event-c", "shared-key", "org-a", "project-a", "FARMER", "farmer-c", "CREATE", "{}"),
            )
        self.assertEqual(db.execute("SELECT COUNT(*) FROM sync_events").fetchone()[0], 2)
        db.close()

    def test_conditional_upsert_rejects_equal_or_older_versions(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash,
                organization_id, project_id, version)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            ("farmer-version-1", "Initial", "Farmer", "Village", "qr-version-1",
             "org-1", "project-1", 1),
        )
        statement = """INSERT INTO farmers
            (farmer_id, first_name, last_name, village_name, qr_code_hash,
             organization_id, project_id, version)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (farmer_id) DO UPDATE SET
              first_name = excluded.first_name,
              version = excluded.version
            WHERE farmers.version < excluded.version
              AND farmers.organization_id = excluded.organization_id
              AND farmers.project_id IS excluded.project_id"""
        db.execute(statement, ("farmer-version-1", "Winner", "Farmer", "Village",
                               "qr-version-1", "org-1", "project-1", 2))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        db.execute(statement, ("farmer-version-1", "Stale duplicate", "Farmer", "Village",
                               "qr-version-1", "org-1", "project-1", 2))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 0)
        db.execute(statement, ("farmer-version-1", "Older", "Farmer", "Village",
                               "qr-version-1", "org-1", "project-1", 1))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 0)
        # A concurrent insert/update from another tenant must not take over
        # the same entity ID even if its version number is higher.
        db.execute(statement, ("farmer-version-1", "Cross-tenant", "Farmer", "Village",
                               "qr-version-1", "org-2", "project-2", 9))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 0)
        self.assertEqual(
            db.execute("SELECT first_name, version, organization_id, project_id FROM farmers WHERE farmer_id = ?",
                       ("farmer-version-1",)).fetchone(),
            ("Winner", 2, "org-1", "project-1"),
        )
        db.close()

    def test_canonical_schema_is_a_valid_fresh_database_path(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")

        self.assertIn("organization_id", columns(db, "farmers"))
        self.assertIn("version", columns(db, "surveys"))
        self.assertTrue(
            {"content_type", "content_length", "storage_etag", "uploaded_at"}
            .issubset(columns(db, "evidence"))
        )
        indexes = {row[0] for row in db.execute(
            "SELECT name FROM sqlite_master WHERE type = 'index'"
        )}
        self.assertIn("idx_sync_events_entity", indexes)
        self.assertIn("idx_sync_events_tenant_idempotency", indexes)
        db.close()

    def test_survey_photo_manifest_and_review_guards_are_atomic_in_sqlite(self):
        # Exercise the exact SQLite/JSON1 predicates used by Worker conflict
        # application and evidence review, rather than only inspecting SQL
        # strings in mocked handler tests.
        db = sqlite3.connect(":memory:")
        db.executescript("""
            CREATE TABLE evidence (
              evidence_id TEXT PRIMARY KEY, organization_id TEXT, project_id TEXT,
              entity_type TEXT, entity_id TEXT, evidence_type TEXT, content_hash TEXT,
              content_type TEXT, uploaded_at TEXT, status TEXT, updated_at TEXT
            );
            CREATE TABLE surveys (
              survey_id TEXT PRIMARY KEY, organization_id TEXT, project_id TEXT,
              version INTEGER, photo_manifest_json TEXT
            );
            CREATE TABLE conflicts (
              conflict_id TEXT PRIMARY KEY, organization_id TEXT, project_id TEXT,
              entity_type TEXT, entity_id TEXT, incoming_event_id TEXT,
              resolution_status TEXT
            );
            CREATE TABLE sync_events (
              sync_event_id TEXT PRIMARY KEY, organization_id TEXT, project_id TEXT,
              entity_type TEXT, entity_id TEXT, status TEXT
            );
        """)
        manifest = '{"version":1,"items":[{"evidence_id":"ev-1","content_hash":"' + ("a" * 64) + '"}]}'
        db.execute("INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                   ("ev-1", "org-1", "project-1", "SURVEY", "survey-1", "PHOTO",
                    "a" * 64, "image/jpeg", "uploaded", "PENDING", None))
        db.execute("INSERT INTO surveys VALUES (?,?,?,?,?)",
                   ("survey-1", "org-1", "project-1", 2, manifest))
        db.execute("INSERT INTO conflicts VALUES (?,?,?,?,?,?,?)",
                   ("conflict-1", "org-1", "project-1", "SURVEY", "survey-1",
                    "event-1", "OPEN"))
        db.execute("INSERT INTO sync_events VALUES (?,?,?,?,?,?)",
                   ("event-1", "org-1", "project-1", "SURVEY", "survey-1", "CONFLICT"))

        # Race ordering A: survey already references the evidence, so the
        # evidence review UPDATE cannot reject it.
        review_reject = """UPDATE evidence SET status = ?, updated_at = ?
          WHERE evidence_id = ? AND organization_id = ? AND project_id = ?
            AND status = 'PENDING'
            AND (? <> 'REJECTED' OR NOT EXISTS (
              SELECT 1 FROM surveys s,
                json_each(CASE WHEN json_valid(s.photo_manifest_json)
                  THEN s.photo_manifest_json ELSE '{"items":[]}' END, '$.items') manifest_item
              WHERE s.organization_id = evidence.organization_id
                AND s.project_id = evidence.project_id
                AND json_extract(manifest_item.value, '$.evidence_id') = evidence.evidence_id
            ))"""
        db.execute(review_reject, ("REJECTED", "now", "ev-1", "org-1", "project-1", "REJECTED"))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT status FROM evidence WHERE evidence_id='ev-1'").fetchone()[0],
                         "PENDING")

        # Race ordering B: if rejection commits first, the survey CAS cannot
        # apply because its evidence EXISTS guard requires PENDING/VERIFIED.
        db.execute("UPDATE surveys SET photo_manifest_json = NULL WHERE survey_id='survey-1'")
        db.execute(review_reject, ("REJECTED", "now", "ev-1", "org-1", "project-1", "REJECTED"))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        survey_apply = """UPDATE surveys SET version = ?, photo_manifest_json = ?
          WHERE survey_id = ? AND organization_id = ? AND project_id = ? AND version = ?
            AND EXISTS (SELECT 1 FROM conflicts c JOIN sync_events e
              ON e.sync_event_id = c.incoming_event_id
              WHERE c.conflict_id = ? AND c.organization_id = ?
                AND c.project_id = ? AND c.entity_type = 'SURVEY'
                AND c.entity_id = surveys.survey_id AND c.resolution_status = 'OPEN'
                AND e.status = 'CONFLICT' AND e.entity_type = 'SURVEY'
                AND e.entity_id = c.entity_id AND e.organization_id = c.organization_id
                AND e.project_id = c.project_id)
            AND EXISTS (SELECT 1 FROM evidence ev WHERE ev.evidence_id = ?
              AND ev.organization_id = ? AND ev.project_id = ?
              AND ev.entity_type = 'SURVEY' AND ev.entity_id = surveys.survey_id
              AND ev.evidence_type = 'PHOTO' AND ev.content_hash = ?
              AND ev.content_type LIKE 'image/%' AND ev.uploaded_at IS NOT NULL
              AND ev.status IN ('PENDING', 'VERIFIED'))"""
        db.execute(survey_apply, (3, manifest, "survey-1", "org-1", "project-1", 2,
                                  "conflict-1", "org-1", "project-1", "ev-1",
                                  "org-1", "project-1", "a" * 64))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT version FROM surveys WHERE survey_id='survey-1'").fetchone()[0],
                         2)
        self.assertEqual(db.execute("SELECT resolution_status FROM conflicts WHERE conflict_id='conflict-1'").fetchone()[0],
                         "OPEN")
        self.assertEqual(db.execute("SELECT status FROM sync_events WHERE sync_event_id='event-1'").fetchone()[0],
                         "CONFLICT")

        # Malformed historical manifests are safe to inspect with JSON1 and
        # do not cause review SQL to throw.
        db.execute("UPDATE surveys SET photo_manifest_json='not-json' WHERE survey_id='survey-1'")
        db.execute("UPDATE evidence SET status='PENDING' WHERE evidence_id='ev-1'")
        db.execute(review_reject, ("REJECTED", "now", "ev-1", "org-1", "project-1", "REJECTED"))
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        db.close()

    def test_survey_conflict_batch_transitions_and_audit_are_atomic(self):
        db = sqlite3.connect(":memory:")
        db.executescript("""
            CREATE TABLE surveys (survey_id TEXT PRIMARY KEY, organization_id TEXT,
              project_id TEXT, version INTEGER);
            CREATE TABLE conflicts (conflict_id TEXT PRIMARY KEY, organization_id TEXT,
              project_id TEXT, entity_type TEXT, entity_id TEXT, incoming_event_id TEXT NOT NULL,
              resolution_status TEXT, resolved_by TEXT, resolved_at TEXT);
            CREATE TABLE sync_events (sync_event_id TEXT PRIMARY KEY, organization_id TEXT,
              project_id TEXT, entity_type TEXT, entity_id TEXT, status TEXT,
              applied_at TEXT, error_json TEXT);
            CREATE TABLE audit_log (entity_type TEXT, entity_id TEXT, action TEXT,
              actor_id TEXT, organization_id TEXT, project_id TEXT, device_id TEXT,
              detail_json TEXT);
        """)

        def seed():
            db.execute("DELETE FROM audit_log")
            db.execute("DELETE FROM surveys")
            db.execute("DELETE FROM conflicts")
            db.execute("DELETE FROM sync_events")
            db.execute("INSERT INTO surveys VALUES ('survey-1','org-1','project-1',2)")
            db.execute("INSERT INTO conflicts VALUES ('conflict-1','org-1','project-1','SURVEY','survey-1','event-1','OPEN',NULL,NULL)")
            db.execute("INSERT INTO sync_events VALUES ('event-1','org-1','project-1','SURVEY','survey-1','CONFLICT',NULL,NULL)")

        update_survey = """UPDATE surveys SET version = 3
          WHERE survey_id='survey-1' AND organization_id='org-1'
            AND project_id='project-1' AND version=2
            AND EXISTS (SELECT 1 FROM conflicts c JOIN sync_events e
              ON e.sync_event_id=c.incoming_event_id
              WHERE c.conflict_id='conflict-1' AND c.organization_id='org-1'
                AND c.project_id='project-1' AND c.entity_type='SURVEY'
                AND c.entity_id=surveys.survey_id AND c.resolution_status='OPEN'
                AND e.status='CONFLICT' AND e.entity_type='SURVEY'
                AND e.entity_id=c.entity_id AND e.organization_id=c.organization_id
                AND e.project_id=c.project_id)"""
        apply_event = """UPDATE sync_events SET status='APPLIED', applied_at='now',
          error_json=NULL WHERE sync_event_id='event-1' AND organization_id='org-1'
          AND project_id='project-1' AND status='CONFLICT' AND entity_type='SURVEY'
          AND entity_id='survey-1' AND changes()=1"""
        resolve_conflict = """UPDATE conflicts SET resolution_status='APPLIED',
          resolved_by='manager-1', resolved_at='now' WHERE conflict_id='conflict-1'
          AND organization_id='org-1' AND project_id='project-1'
          AND resolution_status='OPEN' AND entity_type='SURVEY' AND entity_id='survey-1'
          AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id='event-1'
            AND status='APPLIED' AND entity_type='SURVEY' AND entity_id='survey-1'
            AND organization_id='org-1' AND project_id='project-1')"""
        insert_audit = """INSERT INTO audit_log
          (entity_type,entity_id,action,actor_id,organization_id,project_id,device_id,detail_json)
          SELECT 'SURVEY','survey-1','CONFLICT_INCOMING_APPLIED','manager-1',
            'org-1','project-1',NULL,'{}'
          WHERE EXISTS (SELECT 1 FROM conflicts WHERE conflict_id='conflict-1'
            AND resolution_status='APPLIED' AND entity_type='SURVEY' AND entity_id='survey-1')
          AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id='event-1'
            AND status='APPLIED' AND entity_type='SURVEY' AND entity_id='survey-1'
            AND organization_id='org-1' AND project_id='project-1')"""

        # Successful ordered batch: each transition is gated by the previous.
        seed()
        db.commit()
        db.execute("BEGIN")
        db.execute(update_survey)
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        db.execute(apply_event)
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        db.execute(resolve_conflict)
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        db.execute(insert_audit)
        self.assertEqual(db.execute("SELECT changes()").fetchone()[0], 1)
        db.commit()
        self.assertEqual(db.execute("SELECT version FROM surveys").fetchone()[0], 3)
        self.assertEqual(db.execute("SELECT status FROM sync_events").fetchone()[0], "APPLIED")
        self.assertEqual(db.execute("SELECT resolution_status FROM conflicts").fetchone()[0], "APPLIED")
        self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], 1)

        # Simulate an audit insert failure. D1 batch semantics require all
        # earlier statements in the batch to roll back as well.
        seed()
        db.commit()
        db.execute("""CREATE TRIGGER reject_audit BEFORE INSERT ON audit_log
          BEGIN SELECT RAISE(ABORT, 'audit unavailable'); END""")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "audit unavailable"):
            db.execute("BEGIN")
            db.execute(update_survey)
            db.execute(apply_event)
            db.execute(resolve_conflict)
            db.execute(insert_audit)
            db.commit()
        db.rollback()
        self.assertEqual(db.execute("SELECT version FROM surveys").fetchone()[0], 2)
        self.assertEqual(db.execute("SELECT status FROM sync_events").fetchone()[0], "CONFLICT")
        self.assertEqual(db.execute("SELECT resolution_status FROM conflicts").fetchone()[0], "OPEN")
        self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], 0)
        db.close()

    def test_read_only_ownership_inventory_reports_unassigned_rows_and_relationships(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash)
               VALUES (?, ?, ?, ?, ?)""",
            ("farmer-inventory-1", "Test", "Farmer", "Village", "qr-inventory-1"),
        )
        db.execute(
            """INSERT INTO plots
               (plot_id, farmer_id, area_hectares, geometry_type, geojson_data)
               VALUES (?, ?, ?, ?, ?)""",
            ("plot-inventory-1", "farmer-inventory-1", 1.0, "Polygon", '{"type":"Polygon"}'),
        )
        db.execute(
            """INSERT INTO surveys
               (survey_id, plot_id, farmer_id, agent_id, schema_id, schema_version,
                survey_duration_seconds, form_data_json, merkle_proof_hash)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            ("survey-inventory-1", "plot-inventory-1", "farmer-inventory-1",
             "agent-1", "schema-1", 1, 60, "{}", "proof-1"),
        )
        db.commit()

        inventory = (FIXTURES / "P0_01B_OWNERSHIP_INVENTORY.sql").read_text(encoding="utf-8")
        pending = ""
        result_sets = []
        for line in inventory.splitlines(keepends=True):
            pending += line
            if sqlite3.complete_statement(pending):
                statement = pending.strip()
                pending = ""
                if statement:
                    cursor = db.execute(statement)
                    if cursor.description:
                        result_sets.append(cursor.fetchall())
        self.assertEqual(pending.strip(), "")
        self.assertEqual(len(result_sets), 7)
        self.assertEqual(result_sets[0][0][0], "farmer-inventory-1")
        self.assertEqual(result_sets[1][0][0], "plot-inventory-1")
        self.assertEqual(result_sets[1][0][-1], "FARMER_SCOPE_INCOMPLETE")
        self.assertEqual(result_sets[2][0][0], "survey-inventory-1")
        self.assertEqual(result_sets[2][0][-1], "FARMER_SCOPE_INCOMPLETE")
        summary = {row[0]: row[1:] for row in result_sets[6]}
        self.assertEqual(summary["farmers"], (1, 1))
        self.assertEqual(summary["plots"], (1, 1))
        self.assertEqual(summary["surveys"], (1, 1))
        # The inventory is read-only: no tenant values were populated.
        self.assertEqual(
            db.execute("SELECT organization_id, project_id FROM farmers WHERE farmer_id = ?",
                       ("farmer-inventory-1",)).fetchone(),
            (None, None),
        )
        db.close()

    def test_read_only_ownership_inventory_includes_fully_scoped_rows_with_unassigned_links(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash)
               VALUES ('farmer-unassigned-link', 'Test', 'Farmer', 'Village', 'qr-unassigned-link')"""
        )
        db.execute(
            """INSERT INTO plots
               (plot_id, farmer_id, area_hectares, geometry_type, geojson_data,
                organization_id, project_id)
               VALUES ('plot-scoped-link', 'farmer-unassigned-link', 1, 'Polygon',
                       '{"type":"Polygon"}', 'org-a', 'project-a')"""
        )
        db.execute(
            """INSERT INTO surveys
               (survey_id, plot_id, farmer_id, agent_id, schema_id, schema_version,
                survey_duration_seconds, form_data_json, merkle_proof_hash,
                organization_id, project_id)
               VALUES ('survey-scoped-link', 'plot-scoped-link', 'farmer-unassigned-link',
                       'agent-1', 'schema-1', 1, 60, '{}', 'proof-link', 'org-a', 'project-a')"""
        )
        db.commit()
        inventory = (FIXTURES / "P0_01B_OWNERSHIP_INVENTORY.sql").read_text(encoding="utf-8")
        pending = ""
        result_sets = []
        for line in inventory.splitlines(keepends=True):
            pending += line
            if sqlite3.complete_statement(pending):
                statement = pending.strip()
                pending = ""
                if statement:
                    cursor = db.execute(statement)
                    if cursor.description:
                        result_sets.append(cursor.fetchall())
        plot_rows = {row[0]: row for row in result_sets[1]}
        survey_rows = {row[0]: row for row in result_sets[2]}
        self.assertEqual(plot_rows["plot-scoped-link"][-1], "FARMER_SCOPE_INCOMPLETE")
        self.assertEqual(survey_rows["survey-scoped-link"][-1], "FARMER_SCOPE_INCOMPLETE")
        db.close()

    def test_read_only_ownership_inventory_flags_cross_scope_plot_and_survey_links(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash,
                organization_id, project_id)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            ("farmer-scope-b", "Scoped", "Farmer", "Village", "qr-scope-b",
             "org-b", "project-b"),
        )
        db.execute(
            """INSERT INTO plots
               (plot_id, farmer_id, area_hectares, geometry_type, geojson_data,
                organization_id, project_id)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            ("plot-scope-a", "farmer-scope-b", 1.0, "Polygon", '{"type":"Polygon"}',
             "org-a", "project-a"),
        )
        db.execute(
            """INSERT INTO surveys
               (survey_id, plot_id, farmer_id, agent_id, schema_id, schema_version,
                survey_duration_seconds, form_data_json, merkle_proof_hash,
                organization_id, project_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            ("survey-scope-b", "plot-scope-a", "farmer-scope-b", "agent-1",
             "schema-1", 1, 60, "{}", "proof-2", "org-b", "project-b"),
        )
        db.commit()

        inventory = (FIXTURES / "P0_01B_OWNERSHIP_INVENTORY.sql").read_text(encoding="utf-8")
        pending = ""
        result_sets = []
        for line in inventory.splitlines(keepends=True):
            pending += line
            if sqlite3.complete_statement(pending):
                statement = pending.strip()
                pending = ""
                if statement:
                    cursor = db.execute(statement)
                    if cursor.description:
                        result_sets.append(cursor.fetchall())
        self.assertEqual(pending.strip(), "")
        plot_rows = {row[0]: row for row in result_sets[1]}
        self.assertEqual(plot_rows["plot-scope-a"][-1], "ORGANIZATION_MISMATCH")
        survey_rows = {row[0]: row for row in result_sets[2]}
        self.assertEqual(survey_rows["survey-scope-b"][-1], "PLOT_ORGANIZATION_MISMATCH")
        # Running the inventory must not repair or mutate either relationship.
        self.assertEqual(
            db.execute("SELECT organization_id, project_id FROM plots WHERE plot_id='plot-scope-a'").fetchone(),
            ("org-a", "project-a"),
        )
        db.close()

    def test_read_only_ownership_inventory_reports_zero_for_all_empty_tables(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        inventory = (FIXTURES / "P0_01B_OWNERSHIP_INVENTORY.sql").read_text(encoding="utf-8")
        pending = ""
        result_sets = []
        for line in inventory.splitlines(keepends=True):
            pending += line
            if sqlite3.complete_statement(pending):
                statement = pending.strip()
                pending = ""
                if statement:
                    cursor = db.execute(statement)
                    if cursor.description:
                        result_sets.append(cursor.fetchall())
        self.assertEqual(pending.strip(), "")
        self.assertEqual(len(result_sets), 7)
        summary = {row[0]: row[1:] for row in result_sets[6]}
        self.assertEqual(set(summary), {
            "farmers", "plots", "surveys", "survey_schemas",
            "marketplace_templates", "sync_queue", "audit_log",
        })
        self.assertTrue(all(counts == (0, 0) for counts in summary.values()))
        db.close()

    def test_empty_database_cannot_be_upgraded_by_legacy_migration_chain(self):
        db = sqlite3.connect(":memory:")
        with self.assertRaisesRegex(sqlite3.OperationalError, "no such table: farmers"):
            run_sql(db, MIGRATIONS / "0001_platform_foundation.sql")
        db.close()

    def test_canonical_schema_must_not_be_followed_by_legacy_migration_0001(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        with self.assertRaisesRegex(sqlite3.OperationalError, "duplicate column name"):
            run_sql(db, MIGRATIONS / "0001_platform_foundation.sql")
        db.close()

    def test_canonical_schema_must_not_be_followed_by_evidence_migration_0002(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")
        with self.assertRaisesRegex(sqlite3.OperationalError, "duplicate column name"):
            run_sql(db, MIGRATIONS / "0002_evidence_storage_hardening.sql")
        db.close()


    def test_fresh_schema_enforces_same_enum_constraints_as_upgrade_migrations(self):
        db = sqlite3.connect(":memory:")
        run_sql(db, WORKER / "schema.sql")

        invalid_statements = [
            ("INSERT INTO organizations (id, name, slug, status) VALUES ('o', 'Org', 'org', 'INVALID')",),
            ("INSERT INTO users (id, organization_id, name, role) VALUES ('u', 'o', 'User', 'INVALID')",),
            ("INSERT INTO users (id, organization_id, name, role, status) VALUES ('u2', 'o', 'User', 'VIEWER', 'INVALID')",),
            ("INSERT INTO projects (id, organization_id, name, status) VALUES ('p', 'o', 'Project', 'INVALID')",),
            ("INSERT INTO project_members (project_id, user_id, role) VALUES ('p', 'u', 'INVALID')",),
            ("INSERT INTO project_members (project_id, user_id, role, status) VALUES ('p2', 'u2', 'MANAGER', 'INVALID')",),
            ("""INSERT INTO sync_events
                (sync_event_id, idempotency_key, organization_id, entity_type, entity_id, operation, payload_json)
                VALUES ('e1', 'key1', 'o', 'FARMER', 'f1', 'INVALID', '{}')""",),
            ("""INSERT INTO sync_events
                (sync_event_id, idempotency_key, organization_id, entity_type, entity_id, operation, payload_json, status)
                VALUES ('e2', 'key2', 'o', 'FARMER', 'f1', 'CREATE', '{}', 'INVALID')""",),
            ("""INSERT INTO conflicts
                (conflict_id, organization_id, entity_type, entity_id, incoming_event_id, incoming_payload_json, resolution_status)
                VALUES ('c1', 'o', 'FARMER', 'f1', 'e1', '{}', 'INVALID')""",),
            ("""INSERT INTO evidence
                (evidence_id, organization_id, entity_type, entity_id, evidence_type, storage_key, content_hash, status)
                VALUES ('v1', 'o', 'FARMER', 'f1', 'PHOTO', 'key', 'hash', 'INVALID')""",),
        ]

        for (statement,) in invalid_statements:
            with self.subTest(statement=statement), self.assertRaises(sqlite3.IntegrityError):
                db.execute(statement)

        db.execute(
            """INSERT INTO conflicts
               (conflict_id, organization_id, entity_type, entity_id,
                incoming_event_id, incoming_payload_json)
               VALUES ('conflict-applied', 'org-1', 'FARM', 'farm-1', 'event-1', '{}')"""
        )
        db.execute(
            "UPDATE conflicts SET resolution_status = 'APPLIED' WHERE conflict_id = 'conflict-applied'"
        )
        self.assertEqual(
            db.execute("SELECT resolution_status FROM conflicts WHERE conflict_id = 'conflict-applied'").fetchone()[0],
            "APPLIED",
        )
        db.close()


if __name__ == "__main__":
    unittest.main()
