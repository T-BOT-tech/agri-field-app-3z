"""Regression tests for the read-only operator ownership mapping validator."""
import csv
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[3]
SCHEMA = ROOT / "worker" / "schema.sql"
VALIDATOR = ROOT / "worker" / "scripts" / "validate_ownership_mapping.py"
FIELDS = [
    "source_table", "source_record_id", "target_organization_id",
    "target_project_id", "decision", "reviewer_id", "reviewed_at",
    "approval_ref", "reason",
]


class OwnershipMappingValidatorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.db_path = Path(self.temp.name) / "snapshot.sqlite"
        db = sqlite3.connect(self.db_path)
        db.executescript(SCHEMA.read_text(encoding="utf-8"))
        db.execute("INSERT INTO organizations (id, name, slug) VALUES ('org-a', 'Org A', 'org-a')")
        db.execute("INSERT INTO organizations (id, name, slug) VALUES ('org-b', 'Org B', 'org-b')")
        db.execute("INSERT INTO projects (id, organization_id, name) VALUES ('project-a', 'org-a', 'Project A')")
        db.execute("INSERT INTO projects (id, organization_id, name) VALUES ('project-b', 'org-b', 'Project B')")
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash)
               VALUES ('farmer-1', 'Aster', 'Bekele', 'Village', 'qr-1')"""
        )
        db.execute(
            """INSERT INTO plots
               (plot_id, farmer_id, area_hectares, geometry_type, geojson_data)
               VALUES ('plot-1', 'farmer-1', 1.0, 'Polygon', '{"type":"Polygon"}')"""
        )
        db.execute(
            """INSERT INTO surveys
               (survey_id, farmer_id, plot_id, agent_id, schema_id, schema_version,
                survey_duration_seconds, form_data_json, merkle_proof_hash)
               VALUES ('survey-1', 'farmer-1', 'plot-1', 'agent-1', 'schema-1', 1,
                       60, '{}', 'proof-1')"""
        )
        db.commit()
        db.close()

    def run_validator(self, rows):
        mapping_path = Path(self.temp.name) / "mapping.csv"
        with mapping_path.open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        database_before = self.db_path.read_bytes()
        result = subprocess.run(
            [sys.executable, str(VALIDATOR), "--database", str(self.db_path),
             "--mapping", str(mapping_path)],
            capture_output=True, text=True, check=False,
        )
        self.assertEqual(
            self.db_path.read_bytes(),
            database_before,
            "ownership mapping validator must never modify the SQLite snapshot",
        )
        return result.returncode, json.loads(result.stdout)

    def row(self, table, record_id, org="org-a", project="project-a", decision="ASSIGN"):
        return {
            "source_table": table,
            "source_record_id": record_id,
            "target_organization_id": org if decision == "ASSIGN" else "",
            "target_project_id": project if decision == "ASSIGN" else "",
            "decision": decision,
            "reviewer_id": "reviewer-1",
            "reviewed_at": "2026-12-02T09:30:00+03:00",
            "approval_ref": "APPROVAL-123",
            "reason": "Verified against signed project register",
        }

    def test_valid_related_mapping_is_dry_run_only(self):
        rows = [
            self.row("farmers", "farmer-1"),
            self.row("plots", "plot-1"),
            self.row("surveys", "survey-1"),
        ]
        code, report = self.run_validator(rows)
        self.assertEqual(code, 0, report)
        self.assertTrue(report["valid"])
        self.assertEqual(report["assign"], 3)
        self.assertEqual(report["mutations_performed"], 0)
        self.assertEqual(report["extraneous_mappings"], [])
        self.assertEqual(report["decisions_by_table"]["farmers"], {
            "assign": 1, "hold": 0, "exclude": 0,
        })
        for table in ("farmers", "plots", "surveys"):
            self.assertEqual(report["ownership_counts"][table]["before"]["complete"], 0)
            self.assertEqual(report["ownership_counts"][table]["after"]["complete"], 1)
            self.assertEqual(report["ownership_counts"][table]["after"]["missing_organization"], 0)
            self.assertEqual(report["ownership_counts"][table]["after"]["missing_project"], 0)
        db = sqlite3.connect(self.db_path)
        self.assertEqual(
            db.execute("SELECT organization_id, project_id FROM farmers WHERE farmer_id='farmer-1'").fetchone(),
            (None, None),
        )
        db.close()

    def test_organization_wide_schema_and_template_are_not_inventory_candidates(self):
        db = sqlite3.connect(self.db_path)
        db.execute(
            """INSERT INTO survey_schemas
               (schema_id, version, title, schema_json, organization_id)
               VALUES ('schema-org', 1, 'Organization schema', '{}', 'org-a')"""
        )
        db.execute(
            """INSERT INTO marketplace_templates
               (template_id, name, version, manifest, organization_id)
               VALUES ('template-org', 'Organization template', 1, '{}', 'org-a')"""
        )
        db.commit()
        db.close()

        # Only the three operational fixture records need explicit decisions.
        unresolved_rows = [
            self.row("farmers", "farmer-1", decision="HOLD"),
            self.row("plots", "plot-1", decision="HOLD"),
            self.row("surveys", "survey-1", decision="HOLD"),
        ]
        code, report = self.run_validator(unresolved_rows)

        self.assertEqual(code, 0, report)
        self.assertEqual(report["inventory_candidate_counts"]["survey_schemas"], 0)
        self.assertEqual(report["inventory_candidate_counts"]["marketplace_templates"], 0)
        for table in ("survey_schemas", "marketplace_templates"):
            counts = report["ownership_counts"][table]
            self.assertTrue(counts["project_optional"])
            self.assertEqual(counts["after"]["complete"], 1)
            self.assertEqual(counts["after"]["missing_organization"], 0)
            self.assertEqual(counts["after"]["missing_project"], 1)

    def test_all_seven_inventory_tables_accept_explicit_decisions(self):
        db = sqlite3.connect(self.db_path)
        db.execute(
            """INSERT INTO survey_schemas
               (schema_id, version, title, schema_json)
               VALUES ('schema-mixed', 1, 'Mixed decision schema', '{}')"""
        )
        db.execute(
            """INSERT INTO marketplace_templates
               (template_id, name, version, manifest)
               VALUES ('template-mixed', 'Mixed decision template', 1, '{}')"""
        )
        db.execute(
            """INSERT INTO sync_queue
               (entity_type, entity_id, action, payload_json)
               VALUES ('farmer', 'farmer-1', 'UPSERT', '{}')"""
        )
        db.execute(
            """INSERT INTO audit_log
               (entity_type, entity_id, action)
               VALUES ('farmer', 'farmer-1', 'REVIEWED')"""
        )
        db.commit()
        db.close()

        rows = [
            self.row("farmers", "farmer-1"),
            self.row("plots", "plot-1"),
            self.row("surveys", "survey-1"),
            self.row("survey_schemas", "schema-mixed@1", decision="HOLD"),
            self.row("marketplace_templates", "template-mixed", decision="EXCLUDE"),
            self.row("sync_queue", "1"),
            self.row("audit_log", "1", decision="HOLD"),
        ]
        code, report = self.run_validator(rows)

        self.assertEqual(code, 0, report)
        self.assertTrue(report["valid"])
        self.assertEqual(report["unmapped_candidates"], [])
        self.assertEqual(report["extraneous_mappings"], [])
        self.assertEqual(report["mapping_rows"], 7)
        self.assertEqual(report["inventory_candidate_counts"], {
            "farmers": 1,
            "plots": 1,
            "surveys": 1,
            "survey_schemas": 1,
            "marketplace_templates": 1,
            "sync_queue": 1,
            "audit_log": 1,
        })
        self.assertEqual(report["assign"], 4)
        self.assertEqual(report["hold"], 2)
        self.assertEqual(report["exclude"], 1)
        self.assertEqual(report["decisions_by_table"]["survey_schemas"]["hold"], 1)
        self.assertEqual(report["decisions_by_table"]["marketplace_templates"]["exclude"], 1)
        self.assertEqual(report["decisions_by_table"]["sync_queue"]["assign"], 1)
        self.assertEqual(report["decisions_by_table"]["audit_log"]["hold"], 1)
        self.assertEqual(report["mutations_performed"], 0)

    def test_rejects_project_from_another_organization(self):
        code, report = self.run_validator([self.row("farmers", "farmer-1", "org-a", "project-b")])
        self.assertEqual(code, 1)
        self.assertTrue(any("belongs to another organization" in error for error in report["errors"]))

    def test_rejects_duplicate_source_mapping(self):
        row = self.row("farmers", "farmer-1")
        code, report = self.run_validator([row, row])
        self.assertEqual(code, 1)
        self.assertTrue(any("duplicate mapping" in error for error in report["errors"]))

    def test_rejects_unknown_source_record(self):
        code, report = self.run_validator([self.row("farmers", "missing-farmer")])
        self.assertEqual(code, 1)
        self.assertTrue(any("source record does not exist" in error for error in report["errors"]))

    def test_rejects_relationship_scope_mismatch(self):
        rows = [
            self.row("farmers", "farmer-1", "org-a", "project-a"),
            self.row("plots", "plot-1", "org-b", "project-b"),
        ]
        code, report = self.run_validator(rows)
        self.assertEqual(code, 1)
        self.assertTrue(any("linked farmer scope" in error for error in report["errors"]))

    def test_rejects_plot_assignment_without_farmer_reference(self):
        db = sqlite3.connect(self.db_path)
        db.execute(
            """INSERT INTO plots
               (plot_id, area_hectares, geometry_type, geojson_data)
               VALUES ('plot-orphan', 1.0, 'Polygon', '{"type":"Polygon"}')"""
        )
        db.commit()
        db.close()
        code, report = self.run_validator([self.row("plots", "plot-orphan")])
        self.assertEqual(code, 1)
        self.assertTrue(any("farmer reference is missing" in error for error in report["errors"]))

    def test_rejects_survey_whose_plot_belongs_to_another_farmer(self):
        db = sqlite3.connect(self.db_path)
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash)
               VALUES ('farmer-2', 'Mekdes', 'Alemu', 'Village', 'qr-2')"""
        )
        db.execute("UPDATE surveys SET farmer_id='farmer-2' WHERE survey_id='survey-1'")
        db.commit()
        db.close()
        rows = [
            self.row("farmers", "farmer-2"),
            self.row("plots", "plot-1"),
            self.row("surveys", "survey-1"),
        ]
        code, report = self.run_validator(rows)
        self.assertEqual(code, 1)
        self.assertTrue(any("different farmer" in error for error in report["errors"]))

    def test_rejects_survey_linked_to_plot_without_farmer_reference(self):
        db = sqlite3.connect(self.db_path)
        db.execute("UPDATE plots SET farmer_id=NULL WHERE plot_id='plot-1'")
        db.commit()
        db.close()
        rows = [
            self.row("farmers", "farmer-1"),
            self.row("plots", "plot-1"),
            self.row("surveys", "survey-1"),
        ]
        code, report = self.run_validator(rows)
        self.assertEqual(code, 1)
        self.assertTrue(any("linked plot has no farmer reference" in error
                            for error in report["errors"]))

    def test_inventory_flags_survey_linked_to_plot_without_farmer_reference(self):\n        db = sqlite3.connect(self.db_path)\n        db.execute("UPDATE plots SET farmer_id=NULL, organization_id='org-a', project_id='project-a' WHERE plot_id='plot-1'")\n        db.execute("UPDATE farmers SET organization_id='org-a', project_id='project-a' WHERE farmer_id='farmer-1'")\n        db.execute("UPDATE surveys SET organization_id='org-a', project_id='project-a' WHERE survey_id='survey-1'")\n        db.commit()\n        db.close()\n        rows = [\n            self.row("plots", "plot-1", decision="HOLD"),\n            self.row("surveys", "survey-1", decision="HOLD"),\n        ]\n        code, report = self.run_validator(rows)\n        self.assertEqual(code, 0, report)\n        self.assertEqual(report["inventory_candidate_counts"]["plots"], 1)\n        self.assertEqual(report["inventory_candidate_counts"]["surveys"], 1)\n        self.assertEqual(report["unmapped_candidates"], [])\n\n    def test_dry_run_rejects_inventory_candidate_without_explicit_decision(self):
        code, report = self.run_validator([])
        self.assertEqual(code, 1)
        self.assertEqual(report["unmapped_candidates"], [
            {"source_table": "farmers", "source_record_id": "farmer-1"},
            {"source_table": "plots", "source_record_id": "plot-1"},
            {"source_table": "surveys", "source_record_id": "survey-1"},
        ])
        self.assertTrue(any("no explicit mapping decision" in error for error in report["errors"]))

    def test_hold_is_an_explicit_reconciled_decision(self):
        code, report = self.run_validator([
            self.row("farmers", "farmer-1", decision="HOLD"),
            self.row("plots", "plot-1", decision="HOLD"),
            self.row("surveys", "survey-1", decision="HOLD"),
        ])
        self.assertEqual(code, 0, report)
        self.assertEqual(report["hold"], 3)
        self.assertEqual(report["unmapped_candidates"], [])
        self.assertEqual(report["decisions_by_table"]["plots"]["hold"], 1)
        self.assertEqual(report["ownership_counts"]["farmers"]["before"],
                         report["ownership_counts"]["farmers"]["after"])

    def test_rejects_mapping_for_record_outside_inventory(self):
        db = sqlite3.connect(self.db_path)
        db.execute(
            """INSERT INTO farmers
               (farmer_id, first_name, last_name, village_name, qr_code_hash,
                organization_id, project_id)
               VALUES ('farmer-complete', 'Liya', 'Tesfaye', 'Village', 'qr-3',
                       'org-a', 'project-a')"""
        )
        db.commit()
        db.close()
        before = self.db_path.read_bytes()
        code, report = self.run_validator([
            self.row("farmers", "farmer-1"),
            self.row("farmers", "farmer-complete"),
            self.row("plots", "plot-1"),
            self.row("surveys", "survey-1"),
        ])
        self.assertEqual(self.db_path.read_bytes(), before)
        self.assertEqual(code, 1)
        self.assertEqual(report["extraneous_mappings"], [
            {"source_table": "farmers", "source_record_id": "farmer-complete"},
        ])
        self.assertTrue(any("not present in the ownership inventory" in error
                            for error in report["errors"]))

    def test_rejects_timestamp_without_timezone(self):
        row = self.row("farmers", "farmer-1")
        row["reviewed_at"] = "2026-12-02T09:30:00"
        code, report = self.run_validator([row])
        self.assertEqual(code, 1)
        self.assertTrue(any("explicit timezone" in error for error in report["errors"]))


if __name__ == "__main__":
    unittest.main()
