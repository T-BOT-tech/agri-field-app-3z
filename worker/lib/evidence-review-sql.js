// Shared SQL predicate used by the evidence review handler and isolated D1 runtime test.
export const EVIDENCE_REJECTION_MANIFEST_GUARD_SQL = `
  AND (? <> 'REJECTED' OR NOT EXISTS (
    SELECT 1 FROM surveys s,
      json_each(CASE WHEN json_valid(s.photo_manifest_json) THEN s.photo_manifest_json ELSE '{"items":[]}' END, '$.items') manifest_item
    WHERE s.organization_id = evidence.organization_id AND s.project_id = evidence.project_id
      AND json_extract(manifest_item.value, '$.evidence_id') = evidence.evidence_id
  ))
`;
