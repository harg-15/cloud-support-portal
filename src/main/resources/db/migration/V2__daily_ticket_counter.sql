-- One row per day; last_value = the last ticket number used that day
CREATE TABLE ticket_daily_counter (
    counter_date DATE    PRIMARY KEY,
    last_value   INTEGER NOT NULL
);

-- Carry over numbers already used, so new tickets don't collide with existing ones
INSERT INTO ticket_daily_counter (counter_date, last_value)
SELECT to_date(substring(ticket_no FROM 4 FOR 8), 'YYYYMMDD'),
       max(substring(ticket_no FROM 13)::int)
FROM support_ticket
GROUP BY 1;

-- The old global sequence is no longer used
DROP SEQUENCE ticket_no_seq;
