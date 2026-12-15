/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Template Engine
 *
 * Security invariants:
 * - Strictly allowlists 11 official template codes; NEVER accepts arbitrary raw HTML from callers.
 * - Escapes all dynamic text variables against HTML/XSS injection.
 * - Strips CRLF characters from headers/subjects to prevent header injection.
 * - Locks every CTA link strictly to CTK_ALLOWED_ORIGIN + validated relative actionPath.
 */

var CTK_ALLOWED_TEMPLATES = {
  VERIFICATION_CODE: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 您的安全驗證碼通知',
  },
  VERIFY_EMAIL: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 請驗證您的電子郵件地址',
  },
  PASSWORD_RESET: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 密碼重設要求通知',
  },
  PASSWORD_RESET_SUCCESS: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 密碼已成功更新通知',
  },
  SECURITY_ALERT: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 帳號安全異動通知',
  },
  TEACHER_APPLICATION_SUBMITTED: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 已收到您的教師資格申請',
  },
  TEACHER_REVIEW_RESULT: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 教師資格審核結果通知',
  },
  ADMIN_NOTIFICATION: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 管理員系統通知',
  },
  SYSTEM_ANNOUNCEMENT: {
    mandatory: false,
    defaultSubject: '[碼上學 CODE TO KNOW] 平台最新公告通知',
  },
  EXAM_PRACTICAL_REMINDER: {
    mandatory: false,
    defaultSubject: '[碼上學 CODE TO KNOW] 模擬測驗／術科練習提醒',
  },
  LEARNING_TASK: {
    mandatory: false,
    defaultSubject: '[碼上學 CODE TO KNOW] 本週學習任務與進度摘要',
  },
};

function isAllowedGasTemplateCode(code) {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(CTK_ALLOWED_TEMPLATES, code);
}

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeader(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 180);
}

/**
 * Joins CTK_ALLOWED_ORIGIN with a strictly relative path (starts with '/' and not '//').
 * Rejects javascript:, data:, http://, https://external.evil, backslashes, and control chars.
 */
function buildSafeActionUrl(allowedOrigin, rawPath) {
  var origin = String(allowedOrigin || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) {
    return null;
  }
  if (rawPath === undefined || rawPath === null || rawPath === '') {
    return origin + '/';
  }
  if (typeof rawPath !== 'string') {
    return null;
  }
  var trimmed = rawPath.trim();
  if (
    trimmed.length === 0 ||
    trimmed.charAt(0) !== '/' ||
    trimmed.indexOf('//') === 0 ||
    trimmed.indexOf('\\') !== -1 ||
    /[\r\n\s\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return null;
  }
  return origin + trimmed;
}

/**
 * Pre-validates template actionPath BEFORE Replay Cache writes so malicious or missing
 * actionPath requests fail closed without consuming jobId/nonce replay slots.
 */
function validateTemplateActionPath(templateCode, variables, allowedOrigin) {
  if (!isAllowedGasTemplateCode(templateCode)) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_TEMPLATE',
      retryable: false,
      message: 'Template code is not in allowlist.',
    };
  }

  var vars = variables && typeof variables === 'object' ? variables : {};
  var requiresActionPath = templateCode === 'VERIFY_EMAIL' || templateCode === 'PASSWORD_RESET';
  var hasActionPath = vars.actionPath !== undefined && vars.actionPath !== null && vars.actionPath !== '';

  if (requiresActionPath) {
    if (!hasActionPath || typeof vars.actionPath !== 'string') {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ACTION_PATH',
        retryable: false,
        message: 'Template requires a valid relative actionPath.',
      };
    }
    if (!buildSafeActionUrl(allowedOrigin, vars.actionPath)) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ACTION_PATH',
        retryable: false,
        message: 'Template actionPath failed origin-lock safety validation.',
      };
    }
    return { ok: true };
  }

  if (hasActionPath) {
    if (typeof vars.actionPath !== 'string' || !buildSafeActionUrl(allowedOrigin, vars.actionPath)) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ACTION_PATH',
        retryable: false,
        message: 'Optional template actionPath failed origin-lock safety validation.',
      };
    }
  }

  return { ok: true };
}

function wrapBrandHtmlLayout(title, bodyHtml, ctaLabel, ctaUrl, footerNote) {
  var safeTitle = escapeHtml(title);
  var safeFooter = escapeHtml(
    footerNote || '此信件由 碼上學｜CODE TO KNOW 系統自動寄出，請勿直接回覆。'
  );
  var ctaBlock = ctaUrl
    ? '<div style="margin:24px 0;">' +
      '<a href="' +
      escapeHtml(ctaUrl) +
      '" style="display:inline-block;background-color:#526B7B;color:#FFFFFF;text-decoration:none;' +
      'padding:12px 24px;border-radius:8px;font-weight:600;font-size:15px;">' +
      escapeHtml(ctaLabel || '前往碼上學平台') +
      '</a></div>'
    : '';

  return (
    '<!DOCTYPE html><html lang="zh-Hant"><body style="margin:0;padding:24px;background-color:#F5F2EA;' +
    'font-family:\'Noto Sans TC\',\'Inter\',Arial,sans-serif;color:#1E293B;">' +
    '<div style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border-radius:12px;' +
    'border:1px solid #D9D2C4;overflow:hidden;">' +
    '<div style="background-color:#526B7B;padding:20px 28px;border-bottom:3px solid #BDA77E;">' +
    '<div style="font-size:18px;font-weight:700;color:#F5F2EA;letter-spacing:0.5px;">碼上學｜CODE TO KNOW</div>' +
    '<div style="font-size:12px;color:#D9E2EA;margin-top:4px;">碼上學，學無止境。Learn Beyond Limits.</div>' +
    '</div>' +
    '<div style="padding:28px;">' +
    '<h1 style="margin:0 0 16px 0;font-size:20px;color:#1E293B;">' +
    safeTitle +
    '</h1>' +
    '<div style="font-size:15px;line-height:1.7;color:#334155;">' +
    bodyHtml +
    '</div>' +
    ctaBlock +
    '</div>' +
    '<div style="background-color:#F5F2EA;padding:16px 28px;font-size:12px;color:#64748B;border-top:1px solid #D9D2C4;">' +
    safeFooter +
    '</div></div></body></html>'
  );
}

/**
 * Builds sanitized subject, plain-text body, and branded HTML body from an allowlisted templateCode.
 */
function buildEmailTemplate(templateCode, variables, allowedOrigin, customSubject) {
  if (!isAllowedGasTemplateCode(templateCode)) {
    throw new Error('INVALID_TEMPLATE');
  }

  var vars = variables && typeof variables === 'object' ? variables : {};
  var meta = CTK_ALLOWED_TEMPLATES[templateCode];
  var displayName = escapeHtml(vars.displayName || '學習者');
  var subject = sanitizeHeader(customSubject || meta.defaultSubject);
  var ctaUrl = null;
  var ctaLabel = '前往碼上學平台';
  var title = '';
  var bodyHtml = '';
  var textBody = '';

  switch (templateCode) {
    case 'VERIFICATION_CODE': {
      var codeStr = escapeHtml(String(vars.verificationCode || '').trim());
      var mins = Math.max(1, Math.round(Number(vars.expiresMinutes || 15)));
      var purposeLabel = escapeHtml(vars.purposeLabel || '帳號安全驗證');
      title = '安全驗證碼通知';
      ctaLabel = '前往碼上學平台';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/') || allowedOrigin;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>您正在進行 <strong>' + purposeLabel + '</strong>，請於 <strong>' + mins +
        ' 分鐘</strong> 內輸入以下一次性驗證碼：</p>' +
        '<div style="margin:20px 0;padding:16px;text-align:center;background-color:#F5F2EA;border:1px dashed #BDA77E;border-radius:10px;font-size:28px;font-weight:800;letter-spacing:6px;color:#26343D;">' +
        codeStr + '</div>' +
        '<p style="font-size:13px;color:#64748B;">此驗證碼僅供單次使用；若非本人操作，請直接忽略此信件。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您正在進行 ' + String(vars.purposeLabel || '帳號安全驗證') +
        '，驗證碼為：' + String(vars.verificationCode || '').trim() +
        '（' + mins + ' 分鐘內有效）。';
      break;
    }

    case 'VERIFY_EMAIL': {
      var verifyUrl = buildSafeActionUrl(allowedOrigin, vars.actionPath);
      if (!verifyUrl || !vars.actionPath) {
        throw new Error('INVALID_ACTION_PATH');
      }
      var expiresHours = Math.max(1, Math.round(Number(vars.expiresMinutes || 1440) / 60));
      title = '請驗證您的電子郵件地址';
      ctaLabel = '立即驗證電子郵件';
      ctaUrl = verifyUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>感謝您註冊 <strong>碼上學 CODE TO KNOW</strong>。請點擊下方按鈕完成電子郵件驗證，連結將於 <strong>' +
        expiresHours + ' 小時</strong> 後失效。</p>' +
        '<p style="font-size:13px;color:#64748B;">若非本人註冊，請直接忽略此信件。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '請點擊以下連結完成 碼上學 CODE TO KNOW 電子郵件驗證（' + expiresHours + ' 小時內有效）：\n' +
        verifyUrl + '\n\n若非本人註冊，請忽略此信件。';
      break;
    }

    case 'PASSWORD_RESET': {
      var resetUrl = buildSafeActionUrl(allowedOrigin, vars.actionPath);
      if (!resetUrl || !vars.actionPath) {
        throw new Error('INVALID_ACTION_PATH');
      }
      var resetMins = Number(vars.expiresMinutes || 60);
      title = '密碼重設要求通知';
      ctaLabel = '重設帳號密碼';
      ctaUrl = resetUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>我們收到您的密碼重設申請。請於 <strong>' + resetMins +
        ' 分鐘</strong> 內點擊下方按鈕設定新密碼。完成重設後，所有既有裝置的登入階段將自動登出。</p>' +
        '<p style="font-size:13px;color:#64748B;">若非您本人申請，請忽略此信件並確認帳號安全。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '請於 ' + resetMins + ' 分鐘內透過以下連結重設您的密碼：\n' +
        resetUrl + '\n\n若非您本人操作，請忽略此信件。';
      break;
    }

    case 'PASSWORD_RESET_SUCCESS': {
      var resetSuccessPath = vars.actionPath ? vars.actionPath : '/#hero';
      var resetSuccessUrl = buildSafeActionUrl(allowedOrigin, resetSuccessPath);
      if (!resetSuccessUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = '密碼已成功更新';
      ctaLabel = '前往碼上學平台';
      ctaUrl = resetSuccessUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>您的密碼已完成更新，請使用新密碼登入系統。若此操作非您本人執行，請立即聯繫系統管理員。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您的 碼上學 CODE TO KNOW 密碼已成功更新。';
      break;
    }

    case 'SECURITY_ALERT': {
      var eventType = escapeHtml(vars.eventType || '帳號安全設定異動');
      var occurredAt = escapeHtml(vars.occurredAt || new Date().toISOString());
      title = '帳號安全異動通知';
      ctaLabel = '前往檢視帳號安全';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/');
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>系統偵測到您的帳號已完成以下安全異動：</p>' +
        '<div style="background:#F5F2EA;border-left:4px solid #BDA77E;padding:12px 16px;margin:16px 0;">' +
        '<div><strong>異動項目：</strong>' + eventType + '</div>' +
        '<div><strong>發生時間：</strong>' + occurredAt + '</div>' +
        '</div>' +
        '<p>若此操作非您本人執行，請立即重設密碼並聯繫系統管理員。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您的帳號已完成安全異動：' + String(vars.eventType || '帳號安全設定異動') +
        '\n時間：' + String(vars.occurredAt || new Date().toISOString()) +
        '\n\n若非本人操作，請立即重設密碼。';
      break;
    }

    case 'TEACHER_APPLICATION_SUBMITTED': {
      var schoolName = escapeHtml(vars.schoolName || '未填寫');
      var subjectName = escapeHtml(vars.subject || '未填寫');
      title = '已收到您的教師資格申請';
      ctaLabel = '檢視申請進度';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/');
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>我們已收到您提交的教師資格申請，平台管理員將儘速完成審核：</p>' +
        '<ul><li>任教學校／機構：' + schoolName + '</li><li>教學科目：' + subjectName + '</li></ul>' +
        '<p>審核結果出爐後系統將自動寄信通知您。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '我們已收到您的教師資格申請（機構：' + String(vars.schoolName || '') + '，科目：' + String(vars.subject || '') +
        '），審核完成後將立即通知您。';
      break;
    }

    case 'TEACHER_REVIEW_RESULT': {
      var decisionLabel = escapeHtml(vars.decisionLabel || '審核完成');
      var reviewNote = escapeHtml(vars.reviewNote || '請登入平台檢視詳細說明。');
      title = '教師資格審核結果：' + decisionLabel;
      ctaLabel = '前往碼上學平台';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/');
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>您的教師資格申請審核結果為：<strong>' + decisionLabel + '</strong>。</p>' +
        '<div style="background:#F5F2EA;border-left:4px solid #526B7B;padding:12px 16px;margin:16px 0;">' +
        '<strong>審核備註：</strong><br/>' + reviewNote +
        '</div>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您的教師資格申請審核結果：' + String(vars.decisionLabel || '審核完成') +
        '\n審核備註：' + String(vars.reviewNote || '') + '\n';
      break;
    }

    case 'ADMIN_NOTIFICATION': {
      var adminPath = vars.actionPath ? vars.actionPath : '/#admin';
      var adminUrl = buildSafeActionUrl(allowedOrigin, adminPath);
      if (!adminUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      var adminTitle = escapeHtml(vars.title || '管理員系統通知');
      var adminMessage = escapeHtml(vars.message || vars.summary || '系統有一項待處理的管理員通知。');
      title = adminTitle;
      ctaLabel = '開啟管理後台';
      ctaUrl = adminUrl;
      bodyHtml =
        '<p>管理員 ' + displayName + ' 您好：</p>' +
        '<p>' + adminMessage + '</p>';
      textBody =
        '管理員 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '管理員系統通知') + '\n' +
        String(vars.message || vars.summary || '系統有一項待處理的管理員通知。') + '\n';
      break;
    }

    case 'SYSTEM_ANNOUNCEMENT': {
      var annTitle = escapeHtml(vars.title || '平台公告');
      var summary = escapeHtml(vars.summary || '請登入平台查看最新公告內容。');
      var annPath = vars.actionPath ? vars.actionPath : '/';
      var annUrl = buildSafeActionUrl(allowedOrigin, annPath);
      if (!annUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = annTitle;
      ctaLabel = '查看完整公告';
      ctaUrl = annUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>' + summary + '</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '平台公告') + '\n' + String(vars.summary || '') + '\n';
      break;
    }

    case 'EXAM_PRACTICAL_REMINDER': {
      var remTitle = escapeHtml(vars.title || '測驗／術科練習提醒');
      var remSummary = escapeHtml(vars.summary || '您有新的模擬測驗或術科練習待完成。');
      var remPath = vars.actionPath ? vars.actionPath : '/#mock-exam';
      var remUrl = buildSafeActionUrl(allowedOrigin, remPath);
      if (!remUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = remTitle;
      ctaLabel = '立即前往練習';
      ctaUrl = remUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>' + remSummary + '</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '測驗／術科練習提醒') + '\n' + String(vars.summary || '') + '\n';
      break;
    }

    case 'LEARNING_TASK': {
      var taskTitle = escapeHtml(vars.title || '本週學習任務摘要');
      var taskSummary = escapeHtml(vars.summary || '歡迎登入碼上學檢視您的學習進度與建議。');
      var taskPath = vars.actionPath ? vars.actionPath : '/#progress';
      var taskUrl = buildSafeActionUrl(allowedOrigin, taskPath);
      if (!taskUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = taskTitle;
      ctaLabel = '檢視學習歷程';
      ctaUrl = taskUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>' + taskSummary + '</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '本週學習任務摘要') + '\n' + String(vars.summary || '') + '\n';
      break;
    }
  }

  var htmlBody = wrapBrandHtmlLayout(title, bodyHtml, ctaLabel, ctaUrl);
  return {
    subject: subject,
    textBody: textBody,
    htmlBody: htmlBody,
    mandatory: meta.mandatory,
  };
}
