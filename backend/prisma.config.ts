import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

const zhiqEnvPath = path.resolve(process.cwd(), '.env.zhiq');
if (fs.existsSync(zhiqEnvPath)) {
  dotenv.config({ path: zhiqEnvPath, override: true });
} else {
  dotenv.config();
}

function getSafeDatabaseUrl(): string {
  const url = process.env.DATABASE_URL || '';
  if (!url) {
    throw new Error('DATABASE_URL is required for Prisma');
  }
  // Safety guard: never allow ZHIQ to target legacy CODE TO KNOW databases
  if (
    url.includes('/code_to_know') ||
    url.includes('ypibmyfxfhsyfdwxprpi') ||
    url.includes('jgtmtlrckujfkcyoheqy')
  ) {
    throw new Error('SAFETY BLOCK: ZHIQ cannot connect to legacy CODE TO KNOW database.');
  }
  return url;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    get url() {
      return getSafeDatabaseUrl();
    },
  },
});
