-- AI 사진 읽기 결과와 저장된 전표 비교 (읽기 전용)
-- 연결: ai_slip_readings.photo_sha256 = sales_slip_photos.sha256, 저장 직전의 마지막 읽기를 사용한다.
-- 품목은 순번으로 비교한다. 사용자가 품목을 추가·삭제하면 이후 품목이 어긋나므로 품목 수가 같은 전표만 비교한다.
-- 사용: psql -v since="'2026-12-18'" -f slip-reading-comparison.sql

\if :{?since}
\else
\set since '''2000-01-01'''
\endif

DROP TABLE IF EXISTS pg_temp.reading_pairs;
CREATE TEMP TABLE reading_pairs AS
SELECT s.id AS slip_id, s.sales_type, s.sale_date, s.partner_id, r.result
  FROM sales_slip_photos p
  JOIN sales_slips s ON s.id = p.sales_slip_id
  JOIN LATERAL (
    SELECT result FROM ai_slip_readings r
     WHERE r.photo_sha256 = p.sha256 AND r.read_at <= p.created_at
     ORDER BY r.read_at DESC LIMIT 1
  ) r ON true
 WHERE p.created_at >= :since::timestamp;

-- 1. 전표 단위: 연결 수, 읽지 못함, 필드별 일치
SELECT count(*) AS linked_slips,
       count(*) FILTER (WHERE result IS NULL) AS unreadable,
       count(*) FILTER (WHERE result ->> 'salesType' = sales_type) AS sales_type_same,
       count(*) FILTER (WHERE result ->> 'saleDate' = sale_date::text) AS sale_date_same,
       count(*) FILTER (WHERE result ->> 'saleDate' IS NULL) AS sale_date_blank,
       count(*) FILTER (WHERE (result ->> 'partnerId')::bigint = partner_id) AS partner_same,
       count(*) FILTER (WHERE result ->> 'partnerId' IS NULL) AS partner_blank,
       count(*) FILTER (
         WHERE jsonb_array_length(result -> 'items')
             = (SELECT count(*) FROM sales_slip_items i WHERE i.sales_slip_id = slip_id)
       ) AS item_count_same
  FROM reading_pairs;

-- 2. 품목 단위 (품목 수가 같은 전표): same / filled(AI 빈값을 채움) / changed
WITH saved AS (
  SELECT i.*, row_number() OVER (PARTITION BY i.sales_slip_id ORDER BY i.id) - 1 AS idx
    FROM sales_slip_items i
), pairs AS (
  SELECT a.value AS ai, s.*
    FROM reading_pairs rp
    CROSS JOIN LATERAL jsonb_array_elements(rp.result -> 'items') WITH ORDINALITY a(value, n)
    JOIN saved s ON s.sales_slip_id = rp.slip_id AND s.idx = a.n - 1
   WHERE jsonb_array_length(rp.result -> 'items')
       = (SELECT count(*) FROM sales_slip_items i WHERE i.sales_slip_id = rp.slip_id)
), fields AS (
  SELECT 'itemName' AS field, replace(ai ->> 'itemName', ' ', '') AS ai_value, replace(item_name, ' ', '') AS saved_value FROM pairs
  UNION ALL SELECT 'varietyId', ai ->> 'varietyId', variety_id::text FROM pairs
  UNION ALL SELECT 'spec', ai ->> 'spec', spec FROM pairs
  UNION ALL SELECT 'boxes', ai ->> 'boxes', boxes::text FROM pairs
  UNION ALL SELECT 'quantity', ai ->> 'quantity', quantity::text FROM pairs
  UNION ALL SELECT 'unitPrice', ai ->> 'unitPrice', unit_price::text FROM pairs
  UNION ALL SELECT 'amount', ai ->> 'amount', amount::text FROM pairs
)
SELECT field,
       count(*) FILTER (WHERE ai_value IS NOT DISTINCT FROM saved_value) AS same,
       count(*) FILTER (WHERE ai_value IS NULL AND saved_value IS NOT NULL) AS filled,
       count(*) FILTER (WHERE ai_value IS NOT NULL AND ai_value IS DISTINCT FROM saved_value) AS changed
  FROM fields
 GROUP BY field
 ORDER BY field;

-- 3. 저장하지 않은 읽기: 저장된 전표 사진과 연결되지 않은 사진 수
SELECT count(DISTINCT r.photo_sha256) AS unsaved_photos
  FROM ai_slip_readings r
 WHERE r.read_at >= :since::timestamp
   AND NOT EXISTS (SELECT 1 FROM sales_slip_photos p WHERE p.sha256 = r.photo_sha256);

-- 4. 용량
SELECT count(*) AS readings, pg_size_pretty(pg_total_relation_size('ai_slip_readings')) AS total_size
  FROM ai_slip_readings;
