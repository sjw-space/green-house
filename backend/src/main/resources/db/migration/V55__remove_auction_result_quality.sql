-- Auction result sheets have no quality column, so the quality field is removed from
-- collected rows and matching rules.
--
-- Fingerprints are the serialized CollectedAuctionRow text and are compared between
-- observations of one result. They are rewritten with the same field order the
-- application now writes, so a later observation of an unchanged row keeps matching.
UPDATE auction_collected_observations
   SET fingerprint = regexp_replace(fingerprint, ',"quality":(null|"([^"\\]|\\.)*")', '')
 WHERE fingerprint LIKE '%"quality":%';

UPDATE auction_collected_observations
   SET raw = raw - 'quality'
 WHERE raw ? 'quality';

UPDATE auction_collected_corrections
   SET corrected = corrected - 'quality'
 WHERE corrected ? 'quality';

UPDATE auction_collected_results
   SET confirmation = jsonb_set(confirmation, '{values}', (confirmation -> 'values') - 'quality')
 WHERE confirmation -> 'values' ? 'quality';

-- Every stored version is rewritten in place, as in V54, so automatic match reviews that
-- name a rules version stay current. QUALITY never decided a match because no collected
-- row carried a quality value.
UPDATE auction_matching_rules
   SET rules = jsonb_set(
         rules,
         '{markets}',
         (SELECT jsonb_agg(
                   jsonb_set(market, '{gradeOrder}', (market -> 'gradeOrder') - 'QUALITY')
                   ORDER BY position)
            FROM jsonb_array_elements(rules -> 'markets') WITH ORDINALITY AS m(market, position)))
 WHERE EXISTS (
   SELECT 1 FROM jsonb_array_elements(rules -> 'markets') AS m(market)
    WHERE market -> 'gradeOrder' ? 'QUALITY');
