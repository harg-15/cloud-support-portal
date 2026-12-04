-- The admin list shows the newest tickets first by default (ORDER BY created_at DESC LIMIT 20).
-- With this index Postgres reads the first 20 rows in order instead of sorting the whole table.
-- Partial index: soft-deleted tickets are never listed, so they don't need to be in it.
CREATE INDEX idx_support_ticket_created_at ON support_ticket (created_at DESC) WHERE deleted_at IS NULL;
