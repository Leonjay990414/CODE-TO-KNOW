import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { hashPassword } from '../src/utils/crypto.js';

const zhiqEnvPath = path.resolve(process.cwd(), '.env.zhiq');
if (fs.existsSync(zhiqEnvPath)) {
  dotenv.config({ path: zhiqEnvPath, override: true });
} else {
  dotenv.config();
}

export const LOCAL_ADMIN_EMAIL = 'admin@zhiq.local';
export const LOCAL_ADMIN_NICKNAME = '知趣系統管理員';

export function validateLocalZhiqAdminDatabaseUrl(rawUrl: string | undefined): {
  host: string;
  port: string;
  dbName: string;
} {
  if (!rawUrl || !rawUrl.trim()) {
    throw new Error('GUARD_BLOCKED: DATABASE_URL 未設定，拒絕執行本機管理員建立腳本。');
  }

  const forbiddenPatterns = [
    'supabase.co',
    'pooler.supabase.com',
    'onrender.com',
    'ypibmyfxfhsyfdwxprpi',
    'jgtmtlrckujfkcyoheqy',
    '/code_to_know',
  ];
  const lower = rawUrl.toLowerCase();
  for (const pat of forbiddenPatterns) {
    if (lower.includes(pat)) {
      throw new Error(`GUARD_BLOCKED: 嚴格拒絕連線至遠端或其他專案資料庫 (${pat})。`);
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('GUARD_BLOCKED: DATABASE_URL 格式無效。');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(`GUARD_BLOCKED: 不支援的資料庫協定 ${parsed.protocol}`);
  }

  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new Error(
      `GUARD_BLOCKED: 資料庫主機只能是 127.0.0.1 或 localhost（偵測到 ${parsed.hostname}）。`
    );
  }

  if (parsed.port !== '5435') {
    throw new Error(`GUARD_BLOCKED: 連接埠必須嚴格為 5435（偵測到 ${parsed.port || 'default'}）。`);
  }

  const dbName = parsed.pathname.replace(/^\/+/, '').split('/')[0];
  if (dbName !== 'zhiq_local') {
    throw new Error(`GUARD_BLOCKED: 資料庫名稱必須嚴格為 zhiq_local（偵測到 ${dbName}）。`);
  }

  return { host: parsed.hostname, port: parsed.port, dbName };
}

export function generateSecureAdminPassword(length = 32): string {
  if (length < 32) {
    throw new Error('Password length must be at least 32 characters');
  }
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*_-+=?';
  const all = upper + lower + digits + symbols;

  const pick = (charset: string) => charset[crypto.randomInt(0, charset.length)];

  const chars: string[] = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(symbols),
    pick(symbols),
  ];

  while (chars.length < length) {
    chars.push(pick(all));
  }

  // Cryptographically uniform Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

async function runCli() {
  const dbUrl = process.env.DATABASE_URL;
  const target = validateLocalZhiqAdminDatabaseUrl(dbUrl);
  const confirmReset = process.argv.includes('--confirm-reset');

  const pool = new pg.Pool({ connectionString: dbUrl, max: 2 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const existing = await prisma.profile.findUnique({
      where: { email: LOCAL_ADMIN_EMAIL },
    });

    if (existing && !confirmReset) {
      console.log(
        JSON.stringify(
          {
            status: 'ALREADY_EXISTS_NO_RESET',
            message:
              '管理員帳號已存在；依安全規範預設不重設密碼。若確需人工確認重設，請顯式加上 --confirm-reset。',
            loginUrl: 'http://localhost:3000',
            email: existing.email,
            nickname: existing.nickname,
            role: existing.role,
            databaseTarget: `${target.host}:${target.port}/${target.dbName}`,
            mustChangePassword: existing.mustChangePassword,
          },
          null,
          2
        )
      );
      return;
    }

    const plainPassword = generateSecureAdminPassword(32);
    const passwordHash = await hashPassword(plainPassword);

    const adminProfile = existing
      ? await prisma.profile.update({
          where: { id: existing.id },
          data: {
            passwordHash,
            nickname: LOCAL_ADMIN_NICKNAME,
            role: 'ADMIN',
            isActive: true,
            mustChangePassword: true,
            emailVerifiedAt: existing.emailVerifiedAt || new Date(),
          },
        })
      : await prisma.profile.create({
          data: {
            email: LOCAL_ADMIN_EMAIL,
            passwordHash,
            nickname: LOCAL_ADMIN_NICKNAME,
            role: 'ADMIN',
            educatorStatus: 'NONE',
            emailVerifiedAt: new Date(),
            isActive: true,
            mustChangePassword: true,
            preferences: {
              create: {
                dailyGoalMinutes: 30,
                theme: 'light',
              },
            },
          },
        });

    await prisma.auditLog.create({
      data: {
        actorId: adminProfile.id,
        action: existing ? 'LOCAL_ADMIN_PASSWORD_RESET' : 'LOCAL_ADMIN_PROVISIONED',
        targetType: 'Profile',
        targetId: adminProfile.id,
        details: { mustChangePassword: true, host: target.host, dbName: target.dbName },
      },
    });

    console.log('==============================================================');
    console.log('ZHIQ 本機預設系統管理員建立完成（明文密碼僅本次一次性顯示）');
    console.log('==============================================================');
    console.log(`建立結果          : ${existing ? 'RESET_WITH_CONFIRMATION' : 'CREATED'}`);
    console.log(`登入網址          : http://localhost:3000`);
    console.log(`管理員帳號        : ${adminProfile.email}`);
    console.log(`顯示名稱          : ${adminProfile.nickname}`);
    console.log(`一次性隨機密碼    : ${plainPassword}`);
    console.log(`實際角色          : ${adminProfile.role}`);
    console.log(`資料庫目標        : ${target.host}:${target.port}/${target.dbName}`);
    console.log(`首次登入需更換密碼: ${adminProfile.mustChangePassword ? '是 (true)' : '否 (false)'}`);
    console.log('==============================================================');
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runCli().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
