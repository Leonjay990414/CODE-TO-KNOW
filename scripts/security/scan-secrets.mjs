#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BINARY_EXT_RE = /\.(png|jpe?g|gif|webp|woff2?|ttf|eot|pdf|mp3|7z|ico|svg|docx|zip)$/i;

const FORBIDDEN_TRACKED_FILE_RES = [
  { name: 'FORBIDDEN_LOCAL_NOTES_FILE', re: /^新增 文字文件\.txt$/i },
  { name: 'FORBIDDEN_DOTENV_FILE', re: /(^|\/)\.env(\.(?!example$)[^/]+)?$/i },
  { name: 'FORBIDDEN_KEY_OR_DUMP', re: /\.(key|pem|p12|pfx|dump|bak|sql\.enc)$/i },
];

const PLACEHOLDER_PASSWORD_RE =
  /^(?:\[[^\]]+\]|<[^>]+>|\*{3,}|\.{3}|redacted|.*secret.*|dummy.*|dev_?pass.*|test_?pass.*|stale.*password|wrong.*pass.*|leak_?pw|password.*|pw|pass|your_[^@]*|example[^@]*|fake[^@]*|mock[^@]*|changeme|placeholder|token\d*)$/i;

const SECRET_LINE_RULES = [
  {
    name: 'CLOUD_POSTGRES_CREDENTIALS',
    test(line) {
      const m = line.match(
        /postgres(?:ql)?:\/\/([^:<>\s${}'"`\\]+):([^@<>\s${}'"`\\]+)@(?!127\.0\.0\.1\b|localhost\b|postgres\b)([a-z0-9.-]+)/i
      );
      if (!m) return false;
      const [, , password] = m;
      return !PLACEHOLDER_PASSWORD_RE.test(password);
    },
  },
  {
    name: 'PRIVATE_KEY_BLOCK',
    test(line) {
      return (
        /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/.test(line) &&
        !/`-----BEGIN/.test(line)
      );
    },
  },
  { name: 'SUPABASE_PAT', re: /\bsbp_[A-Za-z0-9]{20,}\b/ },
  { name: 'RENDER_API_KEY', re: /\brnd_[A-Za-z0-9]{20,}\b/ },
  { name: 'GITHUB_TOKEN', re: /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}\b/ },
  { name: 'GOOGLE_API_KEY', re: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { name: 'OPENAI_STYLE_KEY', re: /\bsk-[A-Za-z0-9]{24,}\b/ },
  { name: 'HARDCODED_JWT', re: /\beyJhbGciOi[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/ },
];

const FRONTEND_FORBIDDEN_VITE_SECRET_RE =
  /VITE_(?:DATABASE_URL|DIRECT_URL|SESSION_SECRET|GAS_HMAC_SECRET|SUPABASE_SERVICE_ROLE_KEY|HMAC_SECRET|ADMIN_PASSWORD)\b/;

function getTrackedFiles() {
  const out = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' });
  return out.split('\0').filter(Boolean);
}

function scanRepo() {
  const files = getTrackedFiles();
  const findings = [];

  for (const relPath of files) {
    const normalized = relPath.replace(/\\/g, '/');
    for (const rule of FORBIDDEN_TRACKED_FILE_RES) {
      if (rule.re.test(normalized)) {
        findings.push({ rule: rule.name, file: normalized, line: 0 });
      }
    }

    if (BINARY_EXT_RE.test(normalized)) continue;
    const absPath = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(absPath)) continue;

    let content;
    try {
      content = fs.readFileSync(absPath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx];
      for (const rule of SECRET_LINE_RULES) {
        const matched = typeof rule.test === 'function' ? rule.test(line) : rule.re.test(line);
        if (matched) {
          findings.push({ rule: rule.name, file: normalized, line: idx + 1 });
        }
      }
      if (normalized.startsWith('frontend/src/') && FRONTEND_FORBIDDEN_VITE_SECRET_RE.test(line)) {
        findings.push({ rule: 'FRONTEND_VITE_SECRET_REF', file: normalized, line: idx + 1 });
      }
    }
  }

  if (findings.length > 0) {
    console.error(`[SECRET-SCAN] FAILED with ${findings.length} finding(s):`);
    for (const f of findings) {
      console.error(` - ${f.rule} at ${f.file}${f.line > 0 ? `:${f.line}` : ''}`);
    }
    process.exit(1);
  }

  console.log(`[SECRET-SCAN] PASS — scanned ${files.length} tracked file(s), 0 secret findings.`);
}

scanRepo();
