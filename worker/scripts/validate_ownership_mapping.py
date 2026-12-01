#!/usr/bin/env python3
"""Read-only validator/dry-run for operator-reviewed legacy ownership mappings."""
from __future__ import annotations

import argparse
import csv
import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

TABLE_KEYS = {
    "farmers": ("farmer_id",),
    "plots": ("plot_id",),
    "surveys": ("survey_id",),
    "survey_schemas": ("schema_id", "version"),
    "marketplace_templates": ("template_id",),
    "sync_queue": ("queue_id",),
    "audit_log": ("log_id",),
}
FIELDS = (
    "source_table", "source_record_id", "target_organization_id",
    "target_project_id", "decision", "reviewer_id", "reviewed_at",
    "approval_ref", "reason",
)
PROJECT_OPTIONAL = {"survey_schemas", "marketplace_templates"}


def parse_record_id(table: str, value: str):
    if table == "survey_schemas":
        if "@" not in value:
            raise ValueError("survey_schemas source_record_id must be schema_id@version")
        schema_id, version = value.rsplit("@", 1)
        if not schema_id or not version.isdigit():
            raise ValueError("survey_schemas source_record_id must be schema_id@integer-version")
        return (schema_id, int(version))
    if table in {"sync_queue", "audit_log"}:
        if not value.isdigit():
            raise ValueError(f"{table} source_record_id must be an integer")
        return (int(value),)
    return (value,)


def effective_scope(conn, table, record_id, mapping):
    decision = mapping.get((table, record_id))
    if decision and decision["decision"] == "ASSIGN":
        return decision["target_organization_id"], decision["target_project_id"]
    key_cols = TABLE_KEYS[table]
    where = " AND ".join(f'"{col}" = ?' for col in key_cols)
    row = conn.execute(
        f'SELECT organization_id, project_id FROM "{table}" WHERE {where}',
        record_id,
    ).fetchone()
    return (row[0], row[1]) if row else (None, None)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, help="SQLite snapshot path; opened read-only")
    parser.add_argument("--mapping", required=True, help="Operator-reviewed CSV mapping")
    args = parser.parse_args()

    errors: list[str] = []
    mappings: dict[tuple[str, tuple], dict] = {}
    proposals = []
    db_uri = Path(args.database).resolve().as_uri() + "?mode=ro"
    try:
        conn = sqlite3.connect(db_uri, uri=True)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA query_only = ON")
    except sqlite3.Error as exc:
        print(json.dumps({"valid": False, "errors": [f"cannot open database read-only: {exc}"]}, indent=2))
        return 2

    try:
        with open(args.mapping, newline="", encoding="utf-8-sig") as stream:
            reader = csv.DictReader(stream)
            if reader.fieldnames != list(FIELDS):
                errors.append("CSV header must exactly match the documented ownership mapping columns")
            for line, raw in enumerate(reader, start=2):
                row = {key: (raw.get(key) or "").strip() for key in FIELDS}
                if not any(row.values()):
                    continue
                prefix = f"line {line}"
                decision = row["decision"].upper()
                required_fields = [
                    "source_table", "source_record_id", "decision",
                    "reviewer_id", "reviewed_at", "approval_ref", "reason",
                ]
                if decision == "ASSIGN":
                    required_fields.extend(["target_organization_id"])
                missing = [key for key in required_fields if not row[key]]
                if missing:
                    errors.append(f"{prefix}: missing required values: {', '.join(missing)}")
                    continue
                table = row["source_table"]
                if table not in TABLE_KEYS:
                    errors.append(f"{prefix}: unsupported source_table {table!r}")
                    continue
                try:
                    record_id = parse_record_id(table, row["source_record_id"])
                except ValueError as exc:
                    errors.append(f"{prefix}: {exc}")
                    continue
                identity = (table, record_id)
                if identity in mappings:
                    errors.append(f"{prefix}: duplicate mapping for {table}:{row['source_record_id']}")
                    continue
                if decision not in {"ASSIGN", "HOLD", "EXCLUDE"}:
                    errors.append(f"{prefix}: decision must be ASSIGN, HOLD, or EXCLUDE")
                    continue
                row["decision"] = decision
                try:
                    timestamp = datetime.fromisoformat(row["reviewed_at"].replace("Z", "+00:00"))
                    if timestamp.tzinfo is None or timestamp.utcoffset() is None:
                        raise ValueError("timezone offset required")
                except ValueError:
                    errors.append(f"{prefix}: reviewed_at must be ISO-8601 with an explicit timezone")
                    continue
                if decision == "ASSIGN":
                    if not row["target_organization_id"]:
                        errors.append(f"{prefix}: ASSIGN requires target_organization_id")
                        continue
                    if table not in PROJECT_OPTIONAL and not row["target_project_id"]:
                        errors.append(f"{prefix}: ASSIGN requires target_project_id for {table}")
                        continue
                elif row["target_organization_id"] or row["target_project_id"]:
                    errors.append(f"{prefix}: HOLD/EXCLUDE must not specify target scope")
                    continue
                mappings[identity] = row
                proposals.append(row)

        # Validate target existence and existing ownership without changing rows.
        for (table, record_id), row in mappings.items():
            key_cols = TABLE_KEYS[table]
            where = " AND ".join(f'"{col}" = ?' for col in key_cols)
            source = conn.execute(
                f'SELECT organization_id, project_id FROM "{table}" WHERE {where}',
                record_id,
            ).fetchone()
            if source is None:
                errors.append(f"{table}:{row['source_record_id']}: source record does not exist")
                continue
            if row["decision"] != "ASSIGN":
                continue
            org = conn.execute("SELECT id FROM organizations WHERE id = ?",
                               (row["target_organization_id"],)).fetchone()
            if org is None:
                errors.append(f"{table}:{row['source_record_id']}: target organization does not exist")
                continue
            project_id = row["target_project_id"] or None
            if project_id:
                project = conn.execute(
                    "SELECT organization_id FROM projects WHERE id = ?", (project_id,)
                ).fetchone()
                if project is None:
                    errors.append(f"{table}:{row['source_record_id']}: target project does not exist")
                elif project[0] != row["target_organization_id"]:
                    errors.append(f"{table}:{row['source_record_id']}: target project belongs to another organization")
            if source["organization_id"] not in (None, row["target_organization_id"]):
                errors.append(f"{table}:{row['source_record_id']}: existing organization conflicts with proposed target")
            if source["project_id"] not in (None, project_id):
                errors.append(f"{table}:{row['source_record_id']}: existing project conflicts with proposed target")

        # Check farmer/plot/survey relationships using proposed ASSIGN scopes
        # plus current database scopes. No scope is inferred or written.
        for (table, record_id), row in mappings.items():
            if row["decision"] != "ASSIGN" or table not in {"plots", "surveys"}:
                continue
            key_cols = TABLE_KEYS[table]
            where = " AND ".join(f'"{col}" = ?' for col in key_cols)
            source = conn.execute(f'SELECT * FROM "{table}" WHERE {where}', record_id).fetchone()
            if source is None:
                continue
            expected = (row["target_organization_id"], row["target_project_id"] or None)
            related = []
            if table == "plots":
                if not source["farmer_id"]:
                    errors.append(f"plots:{row['source_record_id']}: farmer reference is missing and cannot be assigned")
                else:
                    related.append(("farmer", "farmers", (source["farmer_id"],)))
            if table == "surveys":
                related.append(("farmer", "farmers", (source["farmer_id"],)))
                if source["plot_id"]:
                    plot = conn.execute(
                        "SELECT farmer_id FROM plots WHERE plot_id = ?", (source["plot_id"],)
                    ).fetchone()
                    if plot is None:
                        errors.append(f"surveys:{row['source_record_id']}: linked plot reference does not exist")
                    elif not plot["farmer_id"]:
                        errors.append(f"surveys:{row['source_record_id']}: linked plot has no farmer reference")
                    elif plot["farmer_id"] != source["farmer_id"]:
                        errors.append(f"surveys:{row['source_record_id']}: linked plot belongs to a different farmer")
                    related.append(("plot", "plots", (source["plot_id"],)))
            for label, related_table, related_id in related:
                scope = effective_scope(conn, related_table, related_id, mappings)
                if scope == (None, None):
                    errors.append(f"{table}:{row['source_record_id']}: linked {label} has unresolved ownership")
                elif scope != expected:
                    errors.append(f"{table}:{row['source_record_id']}: linked {label} scope {scope!r} differs from proposed {expected!r}")

        # Reconcile every row surfaced by the ownership inventory. A mapping
        # must explicitly ASSIGN, HOLD, or EXCLUDE each candidate; omissions
        # are unresolved work and block a valid dry-run.
        candidate_queries = {
            "farmers": "SELECT farmer_id FROM farmers WHERE organization_id IS NULL OR project_id IS NULL",
            "plots": """SELECT p.plot_id FROM plots p
                LEFT JOIN farmers f ON f.farmer_id = p.farmer_id
                WHERE p.organization_id IS NULL OR p.project_id IS NULL
                   OR p.farmer_id IS NULL OR f.farmer_id IS NULL
                   OR f.organization_id IS NULL OR f.project_id IS NULL
                   OR (p.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND p.organization_id <> f.organization_id)
                   OR (p.project_id IS NOT NULL AND f.project_id IS NOT NULL AND p.project_id <> f.project_id)""",
            "surveys": """SELECT s.survey_id FROM surveys s
                LEFT JOIN farmers f ON f.farmer_id = s.farmer_id
                LEFT JOIN plots p ON p.plot_id = s.plot_id
                WHERE s.organization_id IS NULL OR s.project_id IS NULL
                   OR f.farmer_id IS NULL OR f.organization_id IS NULL OR f.project_id IS NULL
                   OR (s.plot_id IS NOT NULL AND p.plot_id IS NULL)
                   OR (s.plot_id IS NOT NULL AND p.plot_id IS NOT NULL AND p.farmer_id IS NULL)
                   OR (s.plot_id IS NOT NULL AND p.plot_id IS NOT NULL AND (p.organization_id IS NULL OR p.project_id IS NULL))
                   OR (s.plot_id IS NOT NULL AND p.farmer_id IS NOT NULL AND p.farmer_id <> s.farmer_id)
                   OR (s.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND s.organization_id <> f.organization_id)
                   OR (s.project_id IS NOT NULL AND f.project_id IS NOT NULL AND s.project_id <> f.project_id)
                   OR (s.plot_id IS NOT NULL AND s.organization_id IS NOT NULL AND p.organization_id IS NOT NULL AND s.organization_id <> p.organization_id)
                   OR (s.plot_id IS NOT NULL AND s.project_id IS NOT NULL AND p.project_id IS NOT NULL AND s.project_id <> p.project_id)""",
            # Project scope is optional for these organization-wide tables.
            # Only a missing organization makes their ownership incomplete.
            "survey_schemas": "SELECT schema_id || '@' || version FROM survey_schemas WHERE organization_id IS NULL",
            "marketplace_templates": "SELECT template_id FROM marketplace_templates WHERE organization_id IS NULL",
            "sync_queue": "SELECT CAST(queue_id AS TEXT) FROM sync_queue WHERE organization_id IS NULL OR project_id IS NULL",
            "audit_log": "SELECT CAST(log_id AS TEXT) FROM audit_log WHERE organization_id IS NULL OR project_id IS NULL",
        }
        uncovered = []
        candidate_counts = {}
        inventory_identities = set()
        for candidate_table, query in candidate_queries.items():
            keys = [str(item[0]) for item in conn.execute(query).fetchall()]
            candidate_counts[candidate_table] = len(keys)
            for key in keys:
                try:
                    identity = (candidate_table, parse_record_id(candidate_table, key))
                except ValueError:
                    identity = (candidate_table, (key,))
                inventory_identities.add(identity)
                if identity not in mappings:
                    uncovered.append({"source_table": candidate_table, "source_record_id": key})
        if uncovered:
            errors.append(f"{len(uncovered)} ownership inventory candidate(s) have no explicit mapping decision")

        # Reject mappings outside the reviewed inventory. Otherwise an operator
        # could accidentally approve a record that is not in this migration scope.
        extraneous = []
        for identity, row in mappings.items():
            if identity not in inventory_identities:
                extraneous.append({
                    "source_table": row["source_table"],
                    "source_record_id": row["source_record_id"],
                })
        if extraneous:
            errors.append(f"{len(extraneous)} mapping row(s) are not present in the ownership inventory")

        # Compute read-only baseline and hypothetical post-mapping scope counts.
        # Only ASSIGN proposals affect the simulated counts; HOLD/EXCLUDE preserve
        # current scope and never imply deletion or reassignment.
        ownership_counts = {}
        for count_table, key_columns in TABLE_KEYS.items():
            key_sql = ", ".join(f'"{column}"' for column in key_columns)
            rows = conn.execute(
                f'SELECT {key_sql}, organization_id, project_id FROM "{count_table}"'
            ).fetchall()
            project_optional = count_table in PROJECT_OPTIONAL
            before = {"total": len(rows), "complete": 0, "missing_organization": 0, "missing_project": 0}
            after = {"total": len(rows), "complete": 0, "missing_organization": 0, "missing_project": 0}
            for source_row in rows:
                record_id = tuple(source_row[index] for index in range(len(key_columns)))
                before_org, before_project = source_row[len(key_columns)], source_row[len(key_columns) + 1]
                after_org, after_project = before_org, before_project
                proposal = mappings.get((count_table, record_id))
                if proposal and proposal["decision"] == "ASSIGN":
                    after_org = proposal["target_organization_id"]
                    after_project = proposal["target_project_id"] or None
                for counts, org_value, project_value in (
                    (before, before_org, before_project),
                    (after, after_org, after_project),
                ):
                    if org_value is None:
                        counts["missing_organization"] += 1
                    if project_value is None:
                        counts["missing_project"] += 1
                    # Organization-wide schemas/templates are valid without a
                    # project. Keep raw missing_project visible, but do not mark
                    # those rows incomplete when organization ownership exists.
                    if org_value is not None and (project_value is not None or project_optional):
                        counts["complete"] += 1
            ownership_counts[count_table] = {
                "project_optional": project_optional,
                "before": before,
                "after": after,
            }

        decisions_by_table = {
            table: {
                decision.lower(): sum(
                    row["source_table"] == table and row["decision"] == decision
                    for row in proposals
                )
                for decision in ("ASSIGN", "HOLD", "EXCLUDE")
            }
            for table in TABLE_KEYS
        }

        report = {
            "valid": not errors,
            "mode": "READ_ONLY_DRY_RUN",
            "database": str(Path(args.database).resolve()),
            "mapping_rows": len(proposals),
            "inventory_candidate_counts": candidate_counts,
            "unmapped_candidates": uncovered,
            "extraneous_mappings": extraneous,
            "ownership_counts": ownership_counts,
            "decisions_by_table": decisions_by_table,
            "assign": sum(r["decision"] == "ASSIGN" for r in proposals),
            "hold": sum(r["decision"] == "HOLD" for r in proposals),
            "exclude": sum(r["decision"] == "EXCLUDE" for r in proposals),
            "errors": errors,
            "proposals": [
                {
                    "source_table": r["source_table"],
                    "source_record_id": r["source_record_id"],
                    "decision": r["decision"],
                    "target_organization_id": r["target_organization_id"] or None,
                    "target_project_id": r["target_project_id"] or None,
                    "reviewer_id": r["reviewer_id"],
                    "approval_ref": r["approval_ref"],
                }
                for r in proposals
            ],
            "mutations_performed": 0,
        }
        print(json.dumps(report, indent=2))
        return 0 if not errors else 1
    except (OSError, sqlite3.Error, csv.Error) as exc:
        print(json.dumps({"valid": False, "errors": [str(exc)], "mutations_performed": 0}, indent=2))
        return 2
    finally:
        conn.close()


if __name__ == "__main__":
    sys.exit(main())
