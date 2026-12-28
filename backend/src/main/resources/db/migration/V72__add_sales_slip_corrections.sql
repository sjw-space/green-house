-- A completed slip can be corrected with a reason, and carries a memo that is never printed.
ALTER TABLE sales_slips
    ADD COLUMN internal_memo text,
    -- Counts every correction, so a screen that shows older values cannot overwrite newer ones.
    ADD COLUMN correction_count integer NOT NULL DEFAULT 0 CHECK (correction_count >= 0);

CREATE SEQUENCE sales_slip_corrections_id_seq INCREMENT BY 50;
CREATE TABLE sales_slip_corrections (
    id bigint PRIMARY KEY DEFAULT nextval('sales_slip_corrections_id_seq'),
    sales_slip_id bigint NOT NULL REFERENCES sales_slips(id),
    correction_no integer NOT NULL CHECK (correction_no > 0),
    corrected_at timestamp NOT NULL,
    corrected_by text,
    reason varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
    -- What a person sees in the history: each corrected value before and after.
    changes jsonb NOT NULL CHECK (jsonb_typeof(changes) = 'array' AND jsonb_array_length(changes) > 0),
    -- Auction lots taken off the shipment, with the history that left with them.
    removed_lots jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(removed_lots) = 'array'),
    CONSTRAINT uk_sales_slip_corrections_no UNIQUE (sales_slip_id, correction_no)
);
ALTER SEQUENCE sales_slip_corrections_id_seq OWNED BY sales_slip_corrections.id;
