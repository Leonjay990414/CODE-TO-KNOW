-- Additive migration: isolate legal identity (legalName, verification metadata) into dedicated private table.
-- Public User queries, leaderboards, and classroom rosters NEVER join this table by default.

CREATE TABLE IF NOT EXISTS "user_private_identities" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "legalName" VARCHAR(80),
    "legalNameVerifiedAt" TIMESTAMP(3),
    "legalNameSource" VARCHAR(48),
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_private_identities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_private_identities_userId_key" ON "user_private_identities"("userId");
CREATE INDEX IF NOT EXISTS "user_private_identities_legalNameVerifiedAt_idx" ON "user_private_identities"("legalNameVerifiedAt");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'user_private_identities_userId_fkey'
    ) THEN
        ALTER TABLE "user_private_identities"
        ADD CONSTRAINT "user_private_identities_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
