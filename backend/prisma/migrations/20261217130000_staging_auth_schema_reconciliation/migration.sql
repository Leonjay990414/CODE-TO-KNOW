-- Additive Staging auth/schema reconciliation.
-- Preserves all existing User rows and values.
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "gender" TEXT DEFAULT 'UNDISCLOSED',
  ADD COLUMN IF NOT EXISTS "birthday" DATE,
  ADD COLUMN IF NOT EXISTS "avatarType" TEXT NOT NULL DEFAULT 'PRESET',
  ADD COLUMN IF NOT EXISTS "avatarPresetId" TEXT DEFAULT 'preset-scholar',
  ADD COLUMN IF NOT EXISTS "syncVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "lastOriginEnv" TEXT;

CREATE TABLE IF NOT EXISTS "VerificationChallenge" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "purpose" TEXT NOT NULL,
  "targetEmail" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VerificationChallenge_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "VerificationChallenge_targetEmail_purpose_usedAt_idx"
  ON "VerificationChallenge"("targetEmail", "purpose", "usedAt");
CREATE INDEX IF NOT EXISTS "VerificationChallenge_userId_purpose_usedAt_idx"
  ON "VerificationChallenge"("userId", "purpose", "usedAt");
CREATE INDEX IF NOT EXISTS "VerificationChallenge_expiresAt_idx"
  ON "VerificationChallenge"("expiresAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'VerificationChallenge_userId_fkey'
  ) THEN
    ALTER TABLE "VerificationChallenge"
      ADD CONSTRAINT "VerificationChallenge_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "VerificationChallenge" ENABLE ROW LEVEL SECURITY;
