# P0-10C — Plot and Survey Evidence Capture

## Scope
Connect existing plot and survey records to the authenticated, offline-first evidence queue.

## Behavior
- Plot records with a known `plot_id` expose `EvidenceCapture` with `entityType=PLOT`.
- Survey submission creates the survey first, then offers `EvidenceCapture` with the persisted `survey_id` and `entityType=SURVEY`.
- Evidence capture remains local-first; upload is handled by the authenticated evidence queue.
- No local credentials or authorization decisions are introduced.

## Acceptance criteria
1. A plot evidence action passes the exact plot ID.
2. A survey evidence action passes the exact newly-created survey ID.
3. Evidence remains queued when offline.
4. Existing farmer evidence behavior remains intact.
5. Mobile CI and tests are green before merge.
