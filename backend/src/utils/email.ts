import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

export interface SendEmailInput {
  profileId?: string;
  to: string;
  subject: string;
  text: string;
  type: string;
}

export async function dispatchZhiqEmail(input: SendEmailInput): Promise<{
  sent: boolean;
  channel: string;
  note?: string;
}> {
  let sent = false;
  let channel = env.EMAIL_PROVIDER;
  let note: string | undefined;

  if (env.EMAIL_PROVIDER === 'console') {
    if (env.NODE_ENV !== 'test') {
      console.info(`[ZHIQ EMAIL CONSOLE] to=${input.to} type=${input.type} subject=${input.subject}`);
    }
    sent = true;
    channel = 'console';
    note = 'Local console mode (not delivered to external inbox)';
  } else if (env.EMAIL_PROVIDER === 'smtp' && env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD) {
    // Placeholder for configured SMTP transport; requires nodemailer/SMTP relay in production
    sent = false;
    note = 'SMTP transport requires external mail relay configuration';
  } else {
    sent = false;
    note = 'EMAIL_PROVIDER not configured for external delivery (NEEDS_USER_ACTION)';
  }

  if (input.profileId) {
    try {
      await prisma.notificationRecord.create({
        data: {
          profileId: input.profileId,
          type: input.type,
          title: input.subject,
          body: input.text.slice(0, 500),
          channel: 'EMAIL',
          status: sent ? 'SENT' : 'FAILED',
        },
      });
    } catch {
      // non-blocking notification audit
    }
  }

  return { sent, channel, note };
}
