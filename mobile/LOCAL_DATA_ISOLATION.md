# Mobile local-data isolation

## Current storage rule

The mobile app opens a SQLite database scoped to the authenticated user ID and the explicitly selected project ID. The scope is hashed into the SQLite filename; changing either identity or project closes the previous database before opening the new one. Pending records remain in their original scoped database when the user signs out or switches projects.

## Existing installations

Older app versions used the unscoped file `agri-field.db`. This file is deliberately not deleted or automatically copied into a user/project database. Its records do not contain a trustworthy authenticated user and project scope, so assigning them to whichever account signs in first would risk cross-tenant data exposure or false attribution.

The old file remains untouched. A future legacy-import workflow must display the records for operator review, require explicit ownership/project mapping, and preserve an export/backup before any copy. Until that workflow exists, legacy unscoped records are preserved but are not shown in the new scoped workspace.

## Operational implications

- Do not manually delete `agri-field.db` during upgrades or troubleshooting.
- Do not copy its contents into a scoped database without an approved ownership mapping.
- Re-signing into the same account and project reopens the same scoped database and its pending sync/evidence queues.
- A different account or project receives a different database file.
