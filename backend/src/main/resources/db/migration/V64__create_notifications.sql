-- Notifications: committed business facts a person did not cause and can act on. They point at
-- the owning module's data and never hold business state, so rows past the retention period
-- (90 days after the last occurrence) are deleted by the application.
-- Drafts with the same group_key merge into one row: counts add up and occurrence_count grows.
-- Times are UTC.
CREATE TABLE notification_events (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(60) NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO')),
    recipient_role VARCHAR(30) NOT NULL,
    source_kind VARCHAR(20) NOT NULL
        CHECK (source_kind IN ('SYSTEM_JOB', 'USER_ACTION', 'AI_AGENT', 'DEVICE')),
    source_name VARCHAR(100) NOT NULL,
    subject_kind VARCHAR(50),
    subject_ref VARCHAR(200),
    group_key VARCHAR(200) NOT NULL,
    counts JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(counts) = 'object'),
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
    occurrence_count INTEGER NOT NULL CHECK (occurrence_count >= 1),
    first_occurred_at TIMESTAMP NOT NULL,
    last_occurred_at TIMESTAMP NOT NULL,
    CONSTRAINT uk_notification_events_group_key UNIQUE (group_key),
    CONSTRAINT ck_notification_events_subject
        CHECK ((subject_kind IS NULL) = (subject_ref IS NULL)),
    CONSTRAINT ck_notification_events_occurred_order
        CHECK (first_occurred_at <= last_occurred_at)
);

CREATE INDEX idx_notification_events_role_recent
    ON notification_events (recipient_role, last_occurred_at DESC, id DESC);
CREATE INDEX idx_notification_events_last_occurred ON notification_events (last_occurred_at);

-- How far each user has read a notification. It is unread while read_occurrence is below the
-- notification's occurrence_count, so a merge committed after reading makes it unread again.
CREATE TABLE notification_reads (
    event_id BIGINT NOT NULL REFERENCES notification_events (id) ON DELETE CASCADE,
    username VARCHAR(100) NOT NULL,
    read_occurrence INTEGER NOT NULL CHECK (read_occurrence >= 1),
    read_at TIMESTAMP NOT NULL,
    PRIMARY KEY (event_id, username)
);
