-- What each notification points at: targets of other modules' kinds, the union of every merged
-- draft (at most 200 per notification; target_count and targets_truncated describe the stored
-- set, the counts JSON keeps exact numbers). The subject column pair becomes the first target.
CREATE TABLE notification_targets (
    notification_id BIGINT NOT NULL REFERENCES notification_events (id) ON DELETE CASCADE,
    kind VARCHAR(50) NOT NULL,
    ref VARCHAR(200) NOT NULL,
    -- The notification's occurrence that added this target.
    first_occurrence INTEGER NOT NULL CHECK (first_occurrence >= 1),
    PRIMARY KEY (notification_id, kind, ref)
);

ALTER TABLE notification_events
    ADD COLUMN target_count INTEGER NOT NULL DEFAULT 0
        CONSTRAINT ck_notification_events_target_count CHECK (target_count BETWEEN 0 AND 200);
ALTER TABLE notification_events
    ADD COLUMN targets_truncated BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO notification_targets (notification_id, kind, ref, first_occurrence)
SELECT id, subject_kind, subject_ref, 1
FROM notification_events
WHERE subject_kind IS NOT NULL;

UPDATE notification_events SET target_count = 1 WHERE subject_kind IS NOT NULL;

ALTER TABLE notification_events DROP CONSTRAINT ck_notification_events_subject;
ALTER TABLE notification_events DROP COLUMN subject_kind;
ALTER TABLE notification_events DROP COLUMN subject_ref;
