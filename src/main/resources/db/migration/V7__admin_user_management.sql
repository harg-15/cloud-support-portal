-- Team management: a second role, temporary passwords and per-user session control.

-- AGENT works on tickets; ADMIN also manages the team
ALTER TABLE admin_user DROP CONSTRAINT chk_admin_user_role;
ALTER TABLE admin_user ADD CONSTRAINT chk_admin_user_role CHECK (role IN ('ADMIN', 'AGENT'));

-- Set when an admin creates the account or resets its password: the person must choose
-- their own password before they can do anything else
ALTER TABLE admin_user ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- Tokens issued before this moment stop working, so changing or resetting a password signs
-- out every other session. Existing users start from their creation time, so nobody is
-- logged out by this migration.
ALTER TABLE admin_user ADD COLUMN password_changed_at TIMESTAMPTZ;
UPDATE admin_user SET password_changed_at = created_at;
ALTER TABLE admin_user ALTER COLUMN password_changed_at SET NOT NULL;
ALTER TABLE admin_user ALTER COLUMN password_changed_at SET DEFAULT now();

ALTER TABLE admin_user ADD COLUMN last_login_at TIMESTAMPTZ;
