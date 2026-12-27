-- Web Push. A subscription is one browser on one device of a signed-in user; the push service
-- endpoint identifies it. role is the account role at subscription time and decides which
-- notifications reach it, like notification_events.recipient_role.
CREATE TABLE push_subscriptions (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    role VARCHAR(30) NOT NULL,
    endpoint VARCHAR(1000) NOT NULL,
    p256dh VARCHAR(200) NOT NULL,
    auth VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT uk_push_subscriptions_endpoint UNIQUE (endpoint)
);

CREATE INDEX idx_push_subscriptions_role ON push_subscriptions (role);
CREATE INDEX idx_push_subscriptions_username ON push_subscriptions (username);

-- Delivery outbox. A row is written in the transaction that records a notification occurrence and
-- sent after commit, outside any transaction, so a push is never sent for a rolled-back fact and a
-- crash between sending and recording only resends (at least once). One PENDING row per
-- notification and subscription: later occurrences reuse it and the push shows the latest state.
-- not_before holds quiet hours and retry backoff. Times are UTC.
CREATE TABLE push_deliveries (
    id BIGSERIAL PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES notification_events (id) ON DELETE CASCADE,
    subscription_id BIGINT NOT NULL REFERENCES push_subscriptions (id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING', 'SENT', 'SKIPPED', 'FAILED')),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    not_before TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL,
    finished_at TIMESTAMP,
    last_error VARCHAR(200),
    CONSTRAINT ck_push_deliveries_finished
        CHECK ((status = 'PENDING') = (finished_at IS NULL))
);

CREATE UNIQUE INDEX uk_push_deliveries_pending
    ON push_deliveries (event_id, subscription_id) WHERE status = 'PENDING';
CREATE INDEX idx_push_deliveries_due ON push_deliveries (not_before, id) WHERE status = 'PENDING';
CREATE INDEX idx_push_deliveries_finished ON push_deliveries (finished_at)
    WHERE status <> 'PENDING';
CREATE INDEX idx_push_deliveries_subscription ON push_deliveries (subscription_id);
