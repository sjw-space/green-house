-- Key matching rules by auction house partner instead of the printed market name, and turn the
-- venue-specific matching branches into per-house settings. Every rules version is rewritten in
-- place (as V54 and V55 did) so the versions results were matched with stay readable.
--
-- A rule market becomes the AUCTION_HOUSE partner of exactly that unique name. A market without
-- such a partner (empty development and test databases) drops its rule and memo aliases: that
-- house no longer supports automatic matching until a form is chosen in settings.
--
-- * form: 음성 → EUMSEONG, 유통(양재) → YANGJAE (the only markets rules accepted).
-- * groupByNumberPrefix: on for 음성, off otherwise (the former 음성-only grouping).
-- * relativeGrades: the former ignoredPrintedGrades, lowest first (특 before 특상).
-- * varietyAliases: the map becomes a list of {source, target, genus}, plus the common alias
--   퍼플 → 미니퍼플 for 카틀레야 that replaces the former purple exceptions.
WITH houses AS (
    SELECT name, min(id) AS id
      FROM business_partners
     WHERE partner_type = 'AUCTION_HOUSE'
     GROUP BY name
    HAVING count(*) = 1
)
UPDATE auction_matching_rules r
   SET rules = (r.rules - 'markets' - 'memoAliases' - 'varietyAliases') || jsonb_build_object(
       'houseRules', COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'auctionHouseId', h.id,
                      'form', CASE m.rule ->> 'market'
                                  WHEN '음성' THEN 'EUMSEONG'
                                  ELSE 'YANGJAE' END,
                      'inheritMemo', COALESCE(m.rule -> 'inheritMemo', 'false'),
                      'readMemoVariety', COALESCE(m.rule -> 'readMemoVariety', 'false'),
                      'groupByNumberPrefix', to_jsonb(m.rule ->> 'market' = '음성'),
                      'gradeOrder', m.rule -> 'gradeOrder',
                      'relativeGrades', COALESCE((
                          SELECT jsonb_agg(g.grade ORDER BY
                                     array_position(ARRAY['특', '특상'], g.grade) NULLS LAST,
                                     g.position)
                            FROM jsonb_array_elements_text(
                                     COALESCE(m.rule -> 'ignoredPrintedGrades', '[]'))
                                 WITH ORDINALITY AS g(grade, position)), '[]'))
                  ORDER BY m.position)
             FROM jsonb_array_elements(r.rules -> 'markets') WITH ORDINALITY AS m(rule, position)
             JOIN houses h ON h.name = m.rule ->> 'market'
            WHERE m.rule ->> 'market' IN ('음성', '유통(양재)')), '[]'),
       'memoAliases', COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'auctionHouseId', h.id,
                      'genus', a.alias -> 'genus',
                      'source', a.alias -> 'source',
                      'varieties', a.alias -> 'varieties')
                  ORDER BY a.position)
             FROM jsonb_array_elements(r.rules -> 'memoAliases') WITH ORDINALITY AS a(alias, position)
             JOIN houses h ON h.name = a.alias ->> 'market'
            WHERE a.alias ->> 'market' IN ('음성', '유통(양재)')
              AND EXISTS (SELECT 1
                            FROM jsonb_array_elements(r.rules -> 'markets') AS m(rule)
                           WHERE m.rule ->> 'market' = a.alias ->> 'market')), '[]'),
       'varietyAliases', COALESCE((
           SELECT jsonb_agg(jsonb_build_object('source', e.key, 'target', e.value, 'genus', NULL)
                  ORDER BY e.key)
             FROM jsonb_each_text(r.rules -> 'varietyAliases') AS e(key, value)), '[]')
           || CASE WHEN r.rules -> 'varietyAliases' ? '퍼플' THEN '[]'::jsonb
                   ELSE '[{"source": "퍼플", "target": "미니퍼플", "genus": "카틀레야"}]'::jsonb END)
 WHERE r.rules ? 'markets';
