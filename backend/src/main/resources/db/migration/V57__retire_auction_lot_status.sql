-- ADR-005 P4: the quantity ledger and review items replace the lot status.
-- returned_quantity now holds farm arrivals only, the ledger balances by CHECK, and the status
-- columns stop being written. current_status is dropped in a later release, after no running
-- instance writes it. Status history rows keep their values.

-- 1. A return confirmed before arrival records existed: the farm confirmed it, so it is an
--    arrival. Its date is the last return status change in farm time, else the last auction.
UPDATE auction_shipment_lots lot
   SET return_confirmed_date = COALESCE(
         (SELECT max(history.changed_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Seoul')::date
            FROM auction_lot_status_history history
           WHERE history.shipment_lot_id = lot.id
             AND history.new_status IN ('RETURNED', 'PARTIALLY_RETURNED')),
         (SELECT max(attempt.auction_date)
            FROM auction_attempts attempt
           WHERE attempt.shipment_lot_id = lot.id),
         (SELECT shipment.shipment_date
            FROM auction_shipments shipment
           WHERE shipment.id = lot.shipment_id))
 WHERE lot.returned_quantity > 0
   AND lot.return_confirmed_date IS NULL
   AND lot.current_status IN ('RETURNED', 'PARTIALLY_RETURNED');

-- 2. Any other unconfirmed return was an inference: it goes back to the remainder and stays
--    visible as the legacy inferred quantity. V56 already opened its review item.
UPDATE auction_shipment_lots
   SET inferred_return_quantity = inferred_return_quantity + returned_quantity,
       waiting_quantity = waiting_quantity + returned_quantity,
       returned_quantity = 0
 WHERE returned_quantity > 0
   AND return_confirmed_date IS NULL;

-- 3. The ledger must already balance; a lot that does not is not corrected automatically.
DO $$
DECLARE
  unbalanced BIGINT;
BEGIN
  SELECT count(*) INTO unbalanced
    FROM auction_shipment_lots
   WHERE sold_quantity < 0 OR waiting_quantity < 0 OR returned_quantity < 0
      OR disposed_quantity < 0 OR inferred_return_quantity < 0
      OR sold_quantity + waiting_quantity + returned_quantity + disposed_quantity
         <> shipped_quantity;
  IF unbalanced > 0 THEN
    RAISE EXCEPTION 'V57: % auction lot(s) do not balance; correct them before migrating',
      unbalanced;
  END IF;
END $$;

ALTER TABLE auction_shipment_lots
  ADD CONSTRAINT ck_auction_shipment_lot_quantities CHECK (
    sold_quantity >= 0 AND waiting_quantity >= 0 AND returned_quantity >= 0
    AND disposed_quantity >= 0 AND inferred_return_quantity >= 0
    AND sold_quantity + waiting_quantity + returned_quantity + disposed_quantity
        = shipped_quantity);

-- 4. Status is no longer written.
ALTER TABLE auction_shipment_lots ALTER COLUMN current_status DROP NOT NULL;
ALTER TABLE auction_lot_status_history ALTER COLUMN new_status DROP NOT NULL;
