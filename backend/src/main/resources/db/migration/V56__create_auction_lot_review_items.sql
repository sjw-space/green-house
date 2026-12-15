-- Lot review becomes an item with a resolution record instead of a reading of lot and result
-- statuses (ADR-005 3.3). Statuses, status history and result inspection values stay unchanged.
CREATE SEQUENCE auction_lot_review_items_id_seq START WITH 1 INCREMENT BY 50;
CREATE TABLE auction_lot_review_items (
  id BIGINT PRIMARY KEY,
  version BIGINT NOT NULL,
  lot_id BIGINT NOT NULL REFERENCES auction_shipment_lots(id) ON DELETE RESTRICT,
  result_line_id BIGINT REFERENCES auction_result_lines(id) ON DELETE RESTRICT,
  review_type VARCHAR(32) NOT NULL,
  status VARCHAR(16) NOT NULL,
  reason TEXT NOT NULL,
  opened_at TIMESTAMP NOT NULL,
  opened_by TEXT,
  window_end_date DATE,
  rule_version BIGINT,
  resolved_at TIMESTAMP,
  resolved_by TEXT,
  resolution VARCHAR(32),
  resolution_reference_id BIGINT,
  resolution_note TEXT,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL,
  CONSTRAINT ck_auction_lot_review_type CHECK (review_type IN (
    'QUANTITY_MISMATCH', 'RESULT_INSPECTION', 'INFERRED_RETURN', 'WINDOW_EXPIRED', 'MANUAL_REVIEW')),
  CONSTRAINT ck_auction_lot_review_status CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
  CONSTRAINT ck_auction_lot_review_resolution CHECK (
    (status = 'OPEN' AND resolved_at IS NULL AND resolved_by IS NULL AND resolution IS NULL
      AND resolution_reference_id IS NULL AND resolution_note IS NULL)
    OR (status = 'RESOLVED' AND resolved_at IS NOT NULL AND resolution IN (
      'RESULT', 'FOLLOW_UP_DECISION', 'ACTUAL_ARRIVAL', 'RETURN_CONFIRMATION',
      'QUANTITY_ADJUSTMENT', 'STATUS_CHANGE', 'MIGRATION'))
    OR (status = 'DISMISSED' AND resolved_at IS NOT NULL AND resolution IS NULL
      AND resolution_reference_id IS NULL AND resolution_note IS NOT NULL)),
  CONSTRAINT ck_auction_lot_review_target CHECK (
    CASE review_type
      WHEN 'RESULT_INSPECTION' THEN result_line_id IS NOT NULL
      WHEN 'INFERRED_RETURN' THEN TRUE
      ELSE result_line_id IS NULL
    END),
  CONSTRAINT ck_auction_lot_review_window CHECK (
    (review_type = 'WINDOW_EXPIRED') = (window_end_date IS NOT NULL)
    AND (window_end_date IS NULL) = (rule_version IS NULL))
);

-- The window ends once, so a lot has at most one expiry item whatever its status.
CREATE UNIQUE INDEX uk_auction_lot_review_window_expired
  ON auction_lot_review_items (lot_id) WHERE review_type = 'WINDOW_EXPIRED';
CREATE UNIQUE INDEX uk_auction_lot_review_result_line
  ON auction_lot_review_items (result_line_id, review_type) WHERE result_line_id IS NOT NULL;
CREATE UNIQUE INDEX uk_auction_lot_review_open_lot_type
  ON auction_lot_review_items (lot_id, review_type)
  WHERE status = 'OPEN' AND result_line_id IS NULL;
CREATE INDEX idx_auction_lot_review_open
  ON auction_lot_review_items (lot_id) WHERE status = 'OPEN';
CREATE INDEX idx_auction_lot_review_lot ON auction_lot_review_items (lot_id, id);

-- Backfill. An inferred-return result line on a lot whose return was confirmed is history; the
-- former query skipped it, so it is created resolved. Other review result lines stay open.
INSERT INTO auction_lot_review_items (
  id, version, lot_id, result_line_id, review_type, status, reason, opened_at,
  resolved_at, resolution, resolution_note, created_at, updated_at)
SELECT nextval('auction_lot_review_items_id_seq'), 0, lot.id, line.id,
       CASE WHEN line.inspection_status = 'RETURN_INFERRED' THEN 'INFERRED_RETURN'
            ELSE 'RESULT_INSPECTION' END,
       CASE WHEN line.inspection_status = 'RETURN_INFERRED'
             AND lot.current_status IN ('RETURNED', 'PARTIALLY_RETURNED') THEN 'RESOLVED'
            ELSE 'OPEN' END,
       '이관: 검수 상태 ' || line.inspection_status,
       line.created_at,
       CASE WHEN line.inspection_status = 'RETURN_INFERRED'
             AND lot.current_status IN ('RETURNED', 'PARTIALLY_RETURNED')
            THEN timezone('UTC', now()) END,
       CASE WHEN line.inspection_status = 'RETURN_INFERRED'
             AND lot.current_status IN ('RETURNED', 'PARTIALLY_RETURNED')
            THEN 'MIGRATION' END,
       CASE WHEN line.inspection_status = 'RETURN_INFERRED'
             AND lot.current_status IN ('RETURNED', 'PARTIALLY_RETURNED')
            THEN '이관 시 반환 확정 확인' END,
       timezone('UTC', now()), timezone('UTC', now())
  FROM auction_result_lines line
  JOIN auction_attempts attempt ON attempt.id = line.auction_attempt_id
  JOIN auction_shipment_lots lot ON lot.id = attempt.shipment_lot_id
 WHERE line.inspection_status IN (
   'MANUAL_REVIEW', 'MATCH_FAILED', 'QUANTITY_MISMATCH', 'RETURN_INFERRED', 'SOURCE_ERROR')
 ORDER BY line.id;

-- Lot statuses that asked for review become open lot items. PARTIALLY_RETURNED waits for the
-- remaining arrival and gets none. An inferred-return lot already covered by an open line item
-- gets no second item.
INSERT INTO auction_lot_review_items (
  id, version, lot_id, review_type, status, reason, opened_at, created_at, updated_at)
SELECT nextval('auction_lot_review_items_id_seq'), 0, lot.id,
       CASE lot.current_status
         WHEN 'REVIEW_REQUIRED' THEN 'MANUAL_REVIEW'
         WHEN 'QUANTITY_MISMATCH' THEN 'QUANTITY_MISMATCH'
         ELSE 'INFERRED_RETURN' END,
       'OPEN', '이관: lot 상태 ' || lot.current_status, lot.updated_at,
       timezone('UTC', now()), timezone('UTC', now())
  FROM auction_shipment_lots lot
 WHERE lot.current_status IN ('REVIEW_REQUIRED', 'QUANTITY_MISMATCH', 'RETURN_INFERRED')
   AND NOT EXISTS (
     SELECT 1 FROM auction_lot_review_items item
      WHERE item.lot_id = lot.id AND item.status = 'OPEN'
        AND item.review_type = 'INFERRED_RETURN' AND lot.current_status = 'RETURN_INFERRED')
 ORDER BY lot.id;
