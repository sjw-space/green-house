-- The aT market of each auction house moves from deployment configuration to settings.
-- Production configured 고양=1, 부산=2, 유통(양재)=3, 음성=4, which are the houses with these
-- names; any other environment links the market only when exactly one house has the name.
CREATE TABLE auction_house_at_markets (
    at_market text PRIMARY KEY CHECK (at_market IN ('GOYANG', 'BUSAN', 'YANGJAE', 'EUMSEONG')),
    auction_house_id bigint NOT NULL UNIQUE REFERENCES business_partners(id)
);

INSERT INTO auction_house_at_markets (at_market, auction_house_id)
SELECT market.code, min(house.id)
  FROM (VALUES ('GOYANG', '고양'), ('BUSAN', '부산'), ('YANGJAE', '유통(양재)'), ('EUMSEONG', '음성'))
       AS market(code, name)
  JOIN business_partners house
    ON house.name = market.name AND house.partner_type = 'AUCTION_HOUSE'
 GROUP BY market.code
HAVING count(*) = 1;
