-- Review dismissal (ADR-005 3.4) replays the lot response like RESULT and RETURN.
-- Only widens the allowed values; existing receipts keep satisfying both constraints.
ALTER TABLE auction_command_receipts DROP CONSTRAINT ck_auction_command_type;
ALTER TABLE auction_command_receipts ADD CONSTRAINT ck_auction_command_type CHECK (
  command_type IN ('RESULT', 'RETURN', 'REVIEW_DISMISS', 'FOLLOW_UP', 'ARRIVAL', 'ARRIVAL_CANCEL'));

ALTER TABLE auction_command_receipts DROP CONSTRAINT ck_auction_command_response;
ALTER TABLE auction_command_receipts ADD CONSTRAINT ck_auction_command_response CHECK (
  jsonb_typeof(response_snapshot) = 'object' AND (
    (command_type IN ('RESULT', 'RETURN', 'REVIEW_DISMISS') AND response_snapshot ? 'id'
      AND response_snapshot->'id' = to_jsonb(lot_id))
    OR
    (command_type IN ('FOLLOW_UP', 'ARRIVAL', 'ARRIVAL_CANCEL')
      AND response_snapshot ? 'followUp'
      AND jsonb_typeof(response_snapshot->'followUp') = 'object'
      AND response_snapshot->'followUp' ? 'lotId'
      AND response_snapshot->'followUp'->'lotId' = to_jsonb(lot_id)
      AND (command_type = 'FOLLOW_UP' OR (
        response_snapshot ? 'arrival'
        AND jsonb_typeof(response_snapshot->'arrival') = 'object'
        AND response_snapshot->'arrival' ? 'lotId'
        AND response_snapshot->'arrival'->'lotId' = to_jsonb(lot_id))))
  )
);
