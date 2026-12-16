-- ADR-005 P4 follow-up. Lot status was retired in V57 and the release that applied it no longer
-- reads or writes the column, so it is dropped here. Status history keeps its own columns.
ALTER TABLE auction_shipment_lots DROP COLUMN current_status;
