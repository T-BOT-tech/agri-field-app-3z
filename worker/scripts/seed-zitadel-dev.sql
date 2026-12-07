-- Synthetic organization and project for the isolated ZITADEL development environment.
-- This file is only executed by the PR #31 staging workflow against agri-field-zitadel-dev.
INSERT OR IGNORE INTO organizations (id, name, slug, status)
VALUES ('zitadel-dev-org', 'Field-App Development', 'field-app-zitadel-dev', 'ACTIVE');

INSERT OR IGNORE INTO projects (id, organization_id, name, project_type, configuration_json, status)
VALUES ('zitadel-dev-project', 'zitadel-dev-org', 'Agri Field Evaluation Test', 'AGRICULTURE', '{}', 'ACTIVE');
