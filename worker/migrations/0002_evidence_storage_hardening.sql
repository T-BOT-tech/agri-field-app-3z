-- P0-09: evidence storage integrity metadata.
-- The dedicated R2 binding is configured separately; this migration records
-- the immutable object facts needed to detect metadata/object drift.
ALTER TABLE evidence ADD COLUMN content_type TEXT;
ALTER TABLE evidence ADD COLUMN content_length INTEGER;
ALTER TABLE evidence ADD COLUMN storage_etag TEXT;
ALTER TABLE evidence ADD COLUMN uploaded_at TEXT;
