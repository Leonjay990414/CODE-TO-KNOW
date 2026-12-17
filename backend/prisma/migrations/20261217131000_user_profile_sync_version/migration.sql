-- Additive reconciliation for the profile synchronization version used by auth responses.
ALTER TABLE "UserProfile"
  ADD COLUMN IF NOT EXISTS "syncVersion" INTEGER NOT NULL DEFAULT 1;
