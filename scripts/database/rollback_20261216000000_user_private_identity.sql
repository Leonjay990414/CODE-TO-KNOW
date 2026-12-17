-- Explicit rollback SQL for 20261216000000_add_user_private_identity_and_legal_name
-- ONLY execute manually on local or approved staging after verified backup if rolling back schema.
-- NEVER execute casually on Staging/Production.

BEGIN;

ALTER TABLE IF EXISTS "user_private_identities"
  DROP CONSTRAINT IF EXISTS "user_private_identities_userId_fkey";

DROP INDEX IF EXISTS "user_private_identities_legalNameVerifiedAt_idx";
DROP INDEX IF EXISTS "user_private_identities_userId_key";
DROP TABLE IF EXISTS "user_private_identities";

COMMIT;
