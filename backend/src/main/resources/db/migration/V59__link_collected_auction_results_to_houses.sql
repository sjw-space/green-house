-- Collected auction results belong to an AUCTION_HOUSE partner instead of a printed name.
-- New fax results are linked by the sender fax number registered for the house; results that
-- already exist are linked once here by the normalized market name, which matches the house name
-- in production. A name shared by several auction houses, or with no house at all, stays NULL.

CREATE TABLE auction_house_fax_senders (
    sender_number text PRIMARY KEY CHECK (sender_number ~ '^[0-9]{7,20}$'),
    auction_house_id bigint NOT NULL REFERENCES business_partners(id),
    created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX ix_auction_house_fax_senders_house ON auction_house_fax_senders (auction_house_id);

ALTER TABLE auction_collected_results
    ADD COLUMN auction_house_id bigint REFERENCES business_partners(id);

UPDATE auction_collected_results r
   SET auction_house_id = house.id
  FROM (
    SELECT min(id) AS id, name
      FROM business_partners
     WHERE partner_type = 'AUCTION_HOUSE'
     GROUP BY name
    HAVING count(*) = 1
  ) house
 WHERE house.name = r.market;

CREATE INDEX ix_auction_collected_results_house_date
    ON auction_collected_results (auction_house_id, auction_date);
