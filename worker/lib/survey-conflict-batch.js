// Production D1 statement builder for applying an immutable SURVEY conflict snapshot.
export function buildSurveyConflictBatch(db, {
  fields, incoming, context, now, nextVersion, conflict, conflictId,
  expectedVersion, evidenceGuards, request,
}) {
  const assignments = [...fields.map(field => `${field} = ?`), 'updated_by = ?', 'updated_at = ?', 'sync_status = ?', 'version = ?'];
  const evidenceGuardSql = evidenceGuards.map(() => `AND EXISTS (SELECT 1 FROM evidence ev WHERE ev.evidence_id = ? AND ev.organization_id = ? AND ev.project_id = ? AND ev.entity_type = 'SURVEY' AND ev.entity_id = surveys.survey_id AND ev.evidence_type = 'PHOTO' AND ev.content_hash = ? AND ev.content_type LIKE 'image/%' AND ev.uploaded_at IS NOT NULL AND ev.status IN ('PENDING', 'VERIFIED'))`).join(' ');
  const values = [...fields.map(field => incoming[field] ?? null), context.userId, now, 'SYNCED', nextVersion,
    conflict.entity_id, context.organizationId, context.projectId, expectedVersion, conflictId, context.organizationId, context.projectId,
    ...evidenceGuards.flatMap(item => [item.evidence_id, context.organizationId, context.projectId, item.content_hash])];
  const updateSurvey = db.prepare(`UPDATE surveys SET ${assignments.join(', ')} WHERE survey_id = ? AND organization_id = ? AND project_id = ? AND version = ? AND EXISTS (SELECT 1 FROM conflicts c JOIN sync_events e ON e.sync_event_id = c.incoming_event_id WHERE c.conflict_id = ? AND c.organization_id = ? AND c.project_id = ? AND c.entity_type = 'SURVEY' AND c.entity_id = surveys.survey_id AND c.resolution_status = 'OPEN' AND e.status = 'CONFLICT' AND e.entity_type = 'SURVEY' AND e.entity_id = c.entity_id AND e.organization_id = c.organization_id AND e.project_id = c.project_id) ${evidenceGuardSql}`).bind(...values);
  const applyEvent = db.prepare(`UPDATE sync_events SET status = 'APPLIED', applied_at = ?, error_json = NULL WHERE sync_event_id = ? AND organization_id = ? AND project_id = ? AND status = 'CONFLICT' AND entity_type = 'SURVEY' AND entity_id = ? AND changes() = 1`)
    .bind(now, conflict.incoming_event_id, context.organizationId, context.projectId, conflict.entity_id);
  const resolveConflict = db.prepare(`UPDATE conflicts SET resolution_status = 'APPLIED', resolved_by = ?, resolved_at = ? WHERE conflict_id = ? AND organization_id = ? AND project_id = ? AND resolution_status = 'OPEN' AND entity_type = 'SURVEY' AND entity_id = ? AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED' AND entity_type = 'SURVEY' AND entity_id = ? AND organization_id = ? AND project_id = ?)`)
    .bind(context.userId, now, conflictId, context.organizationId, context.projectId, conflict.entity_id, conflict.incoming_event_id, conflict.entity_id, context.organizationId, context.projectId);
  const audit = db.prepare(`INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT 'SURVEY', ?, 'CONFLICT_INCOMING_APPLIED', ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM conflicts WHERE conflict_id = ? AND resolution_status = 'APPLIED' AND entity_type = 'SURVEY' AND entity_id = ?) AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED' AND entity_type = 'SURVEY' AND entity_id = ? AND organization_id = ? AND project_id = ?)`)
    .bind(conflict.entity_id, context.userId, context.organizationId, context.projectId, request.headers.get('X-Device-ID') || null,
      JSON.stringify({ conflict_id: conflictId, sync_event_id: conflict.incoming_event_id, previous_version: expectedVersion, version: nextVersion, proof_version: 2 }),
      conflictId, conflict.entity_id, conflict.incoming_event_id, conflict.entity_id, context.organizationId, context.projectId);
  return [updateSurvey, applyEvent, resolveConflict, audit];
}
