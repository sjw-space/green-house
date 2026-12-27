-- Notification types a user does not want pushed to their devices. The notification itself is
-- still stored and shown in the app; only the push is skipped.
CREATE TABLE push_muted_types (
    username VARCHAR(100) NOT NULL,
    notification_type VARCHAR(60) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (username, notification_type)
);
