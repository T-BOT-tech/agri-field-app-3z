-- First-class field work domain: assignments, activities, submissions and review history.
-- Every row is tenant/project scoped. Idempotency keys make offline retries safe.
CREATE TABLE IF NOT EXISTS work_assignments (
  assignment_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  assigned_to TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  instructions TEXT,
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT')),
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'ASSIGNED'
    CHECK (status IN ('ASSIGNED','IN_PROGRESS','SUBMITTED','ACCEPTED','RETURNED','CANCELLED')),
  related_farmer_id TEXT,
  related_farm_id TEXT,
  related_plot_id TEXT,
  form_schema_id TEXT,
  form_schema_version INTEGER,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key),
  FOREIGN KEY (related_farmer_id) REFERENCES farmers(farmer_id),
  FOREIGN KEY (related_farm_id) REFERENCES farms(farm_id),
  FOREIGN KEY (related_plot_id) REFERENCES plots(plot_id)
);

CREATE TABLE IF NOT EXISTS work_assignment_activities (
  activity_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL REFERENCES work_assignments(assignment_id),
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}',
  related_farmer_id TEXT,
  related_farm_id TEXT,
  related_plot_id TEXT,
  survey_id TEXT,
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  occurred_at TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  device_id TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key),
  FOREIGN KEY (related_farmer_id) REFERENCES farmers(farmer_id),
  FOREIGN KEY (related_farm_id) REFERENCES farms(farm_id),
  FOREIGN KEY (related_plot_id) REFERENCES plots(plot_id),
  FOREIGN KEY (survey_id) REFERENCES surveys(survey_id)
);

CREATE TABLE IF NOT EXISTS work_submissions (
  submission_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL REFERENCES work_assignments(assignment_id),
  submitted_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','ACCEPTED','RETURNED')),
  summary TEXT,
  activity_snapshot_json TEXT NOT NULL,
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  idempotency_key TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS work_review_decisions (
  decision_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  submission_id TEXT NOT NULL REFERENCES work_submissions(submission_id),
  assignment_id TEXT NOT NULL REFERENCES work_assignments(assignment_id),
  reviewer_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('ACCEPT','RETURN')),
  reason TEXT,
  idempotency_key TEXT NOT NULL,
  decided_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key),
  CHECK (decision != 'RETURN' OR length(trim(COALESCE(reason,''))) > 0)
);

CREATE INDEX IF NOT EXISTS idx_work_assignments_assignee ON work_assignments(organization_id, project_id, assigned_to, status, due_at);
CREATE INDEX IF NOT EXISTS idx_work_assignments_status ON work_assignments(organization_id, project_id, status, updated_at);
CREATE INDEX IF NOT EXISTS idx_work_activities_assignment ON work_assignment_activities(organization_id, project_id, assignment_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_work_submissions_assignment ON work_submissions(organization_id, project_id, assignment_id, submitted_at);
CREATE INDEX IF NOT EXISTS idx_work_reviews_submission ON work_review_decisions(organization_id, project_id, submission_id, decided_at);
