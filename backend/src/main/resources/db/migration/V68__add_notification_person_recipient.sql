-- A notification goes either to everyone with an account role or to one person (an account, or a
-- profile when profiles are used). Existing rows keep their role.
ALTER TABLE notification_events ALTER COLUMN recipient_role DROP NOT NULL;
ALTER TABLE notification_events ADD COLUMN recipient_username VARCHAR(100);
ALTER TABLE notification_events ADD CONSTRAINT ck_notification_events_recipient
    CHECK ((recipient_role IS NULL) <> (recipient_username IS NULL));

CREATE INDEX idx_notification_events_person_recent
    ON notification_events (recipient_username, last_occurred_at DESC, id DESC)
    WHERE recipient_username IS NOT NULL;
