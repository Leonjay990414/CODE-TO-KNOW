import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/database.js';

const PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';
const DEFAULT_LOCAL_ADMIN_EMAIL = 'local.admin@codetoknow.edu';

function assertLocalDevelopmentOnly(): void {
  const nodeEnv = (process.env.NODE_ENV || 'development').trim().toLowerCase();
  if (nodeEnv === 'production') {
    throw new Error('SECURITY BLOCK: provision-local-admin 嚴禁於 production 環境執行。');
  }

  const dbUrlRaw = process.env.DATABASE_URL || '';
  if (!dbUrlRaw) {
    throw new Error('缺少 DATABASE_URL，無法連接本機開發資料庫。');
  }

  if (dbUrlRaw.toLowerCase().includes(PROD_SUPABASE_REF)) {
    throw new Error('SECURITY BLOCK: 禁止連接 Production Supabase 資料庫。');
  }

  const parsed = new URL(dbUrlRaw);
  const host = parsed.hostname.toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!isLocalHost) {
    throw new Error(
      `SECURITY BLOCK: provision-local-admin 僅允許執行於本機資料庫 (localhost / 127.0.0.1)，偵測到遠端主機 "${host}" 已強制中止。若 Staging 需管理員帳號，請由人工核准後另行操作。`
    );
  }
}

function generateStrongOneTimePassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*_-+=';
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => pool[crypto.randomInt(0, pool.length)];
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

  while (chars.length < 20) {
    chars.push(pick(all));
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

async function ensureRole(name: string, description: string) {
  let role = await prisma.role.findUnique({ where: { name } });
  if (!role) {
    role = await prisma.role.create({ data: { name, description } });
  }
  return role;
}

async function main() {
  assertLocalDevelopmentOnly();

  const args = new Set(process.argv.slice(2));
  const resetOnly = args.has('--reset-only');
  const email = DEFAULT_LOCAL_ADMIN_EMAIL;
  const oneTimePassword = generateStrongOneTimePassword();
  const passwordHash = await bcrypt.hash(oneTimePassword, 12);

  const existing = await prisma.user.findUnique({
    where: { email },
    include: { roles: { include: { role: true } } },
  });

  if (existing && resetOnly) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          mustChangePassword: true,
          status: 'ACTIVE',
          emailVerifiedAt: existing.emailVerifiedAt || new Date(),
        },
      });
      await tx.session.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          userId: existing.id,
          action: 'LOCAL_ADMIN_PASSWORD_RESET',
          details: JSON.stringify({
            email,
            mustChangePassword: true,
            environment: 'local-development-only',
          }),
        },
      });
    });
  } else if (existing) {
    // Dedicated local dev account already exists: rotate one-time password safely without touching any other user
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          mustChangePassword: true,
          status: 'ACTIVE',
          emailVerifiedAt: existing.emailVerifiedAt || new Date(),
        },
      });
      await tx.session.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          userId: existing.id,
          action: 'LOCAL_ADMIN_PROVISION_ROTATED',
          details: JSON.stringify({
            email,
            mustChangePassword: true,
            environment: 'local-development-only',
          }),
        },
      });
    });
  } else {
    const adminRole = await ensureRole('ADMIN', '系統管理員：全系統管理與權限配置');
    const platformRole = await ensureRole('PLATFORM_ADMIN', 'PLATFORM_ADMIN');
    const studentRole = await ensureRole('STUDENT', '學生：可參與課程、題庫練習、模擬測驗及 AI 學習助教');

    const created = await prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName: '本機開發管理員',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        mustChangePassword: true,
        roles: {
          create: [
            { roleId: adminRole.id },
            { roleId: platformRole.id },
            { roleId: studentRole.id },
          ],
        },
        profile: {
          create: {
            nickname: 'Local Dev Admin',
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: created.id,
        action: 'LOCAL_ADMIN_PROVISIONED',
        details: JSON.stringify({
          email,
          roles: ['ADMIN', 'PLATFORM_ADMIN', 'STUDENT'],
          mustChangePassword: true,
          environment: 'local-development-only',
        }),
      },
    });
  }

  console.log('\n==============================================================');
  console.log(' CODE TO KNOW — Local Development Dedicated Admin Provisioned ');
  console.log('==============================================================');
  console.log(' Login URL       : http://localhost:3000/#admin');
  console.log(` Admin Email     : ${email}`);
  console.log(' Assigned Roles  : PLATFORM_ADMIN, ADMIN, STUDENT');
  console.log(` One-Time Secret : ${oneTimePassword}`);
  console.log(' First-Login Req : 登入後系統將強制要求更換為您的新密碼');
  console.log(' Notice          : 僅限本機開發環境，切勿複製或提交至 Git');
  console.log('==============================================================\n');
}

main()
  .catch((err) => {
    console.error('[provision-local-admin] Error:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
