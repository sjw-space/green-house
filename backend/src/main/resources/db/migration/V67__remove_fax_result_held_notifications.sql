-- The "auction house unknown" fax notification was removed; the import still logs held documents.
-- Reads and push deliveries go with their notifications (ON DELETE CASCADE).
DELETE FROM notification_events WHERE type = 'FAX_RESULT_HELD';
DELETE FROM push_muted_types WHERE notification_type = 'FAX_RESULT_HELD';
