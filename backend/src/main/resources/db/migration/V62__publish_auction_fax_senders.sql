-- The fax collector and OCR worker (fax-backup) read which sender numbers belong to an auction
-- house and which result-sheet form that house uses. They see only this view, never the tables.
-- The group role auction_fax_sender_reader is created on the database host, like the fax_ingest
-- roles; when it does not exist yet the grant is skipped and must be run by hand after creating it.

CREATE VIEW auction_fax_senders AS
SELECT s.sender_number,
       s.auction_house_id,
       house_rule.rule ->> 'form' AS result_form
  FROM auction_house_fax_senders s
  LEFT JOIN LATERAL (
    SELECT rule
      FROM auction_matching_rules r
     CROSS JOIN jsonb_array_elements(coalesce(r.rules -> 'houseRules', '[]'::jsonb)) rule
     WHERE r.version = (SELECT max(version) FROM auction_matching_rules)
       AND (rule ->> 'auctionHouseId')::bigint = s.auction_house_id
  ) house_rule ON true;

REVOKE ALL ON auction_fax_senders FROM PUBLIC;

DO $grant$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'auction_fax_sender_reader') THEN
    GRANT SELECT ON auction_fax_senders TO auction_fax_sender_reader;
  END IF;
END
$grant$;
