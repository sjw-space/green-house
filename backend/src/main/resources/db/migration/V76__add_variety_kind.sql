-- A slip line cannot always name one cultivar: the flower has no name, only its genus is written, or
-- several cultivars are mixed. Those entries were registered as ordinary varieties. The kind keeps
-- them apart from cultivars, and from cultivars that are kept under a number until they get a name.
ALTER TABLE varieties ADD COLUMN kind varchar(20) NOT NULL DEFAULT 'NAMED';

-- Slips keep pointing at the same rows, and auction matching keeps reading the same names. A group
-- that already uses one of them keeps it until another variety is chosen for the group.
UPDATE varieties
SET kind = CASE
        WHEN name = '무명' THEN 'SLIP_NAMELESS'
        WHEN name = '혼합' THEN 'SLIP_MIXED'
        ELSE 'SLIP_GENUS'
    END,
    is_active = true
WHERE name IN ('무명', '혼합') OR name = genus;

ALTER TABLE varieties ADD CONSTRAINT ck_varieties_kind
    CHECK (kind IN ('NAMED', 'UNNAMED', 'SLIP_NAMELESS', 'SLIP_GENUS', 'SLIP_MIXED'));

-- Numbers of varieties without a name. A number is not used again after the variety gets a name.
CREATE SEQUENCE variety_unnamed_numbers_seq;
