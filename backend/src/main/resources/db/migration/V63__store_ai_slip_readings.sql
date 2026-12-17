-- What the AI proposed for each slip photo, so saved slips can later be compared with it.
-- photo_sha256 is the hash of the document image sent for reading; the same bytes are attached
-- when the slip is saved, so it joins sales_slip_photos.sha256. Only compact field values are
-- kept: no images and no review reason text. result is NULL when the photo was unreadable.
-- The application deletes rows older than one year when it records new readings.
CREATE TABLE ai_slip_readings (
    id BIGSERIAL PRIMARY KEY,
    photo_sha256 VARCHAR(64) NOT NULL CHECK (photo_sha256 ~ '^[0-9a-f]{64}$'),
    request_id VARCHAR(64) NOT NULL,
    read_at TIMESTAMP NOT NULL,
    result JSONB
);

CREATE INDEX idx_ai_slip_readings_photo ON ai_slip_readings (photo_sha256, read_at DESC);
CREATE INDEX idx_ai_slip_readings_read_at ON ai_slip_readings (read_at);
