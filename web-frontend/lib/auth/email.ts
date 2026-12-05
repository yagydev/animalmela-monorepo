import nodemailer from 'nodemailer';
import { OtpDeliveryError } from './sms';

/**
 * Email OTP over SMTP (works with Amazon SES SMTP, SendGrid SMTP, Zoho, Gmail app password …).
 * Env: SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, SMTP_FROM (or FROM_EMAIL).
 * Without SMTP_HOST: console mock in development, hard failure in production.
 */
let transporter: nodemailer.Transporter | null = null;

function getTransport() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  return transporter;
}

export async function sendOtpEmail(email: string, otp: string): Promise<{ provider: 'smtp' | 'mock' }> {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === 'production') {
      throw new OtpDeliveryError('Email provider is not configured');
    }
    console.info(`[KisaanMela email mock] OTP for ${email}: ${otp}`);
    return { provider: 'mock' };
  }

  const from = process.env.SMTP_FROM || process.env.FROM_EMAIL || 'KisaanMela <no-reply@kisaanmela.com>';
  try {
    await getTransport().sendMail({
      from,
      to: email,
      subject: `${otp} is your KisaanMela verification code`,
      text:
        `Your KisaanMela verification code is ${otp}.\n\n` +
        `It expires in 5 minutes. If you did not request it, you can ignore this email.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
          <h2 style="color:#166534;margin:0 0 12px">KisaanMela</h2>
          <p>Your verification code is</p>
          <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:8px 0">${otp}</p>
          <p style="color:#555">It expires in 5 minutes. Never share this code with anyone.</p>
          <p style="color:#888;font-size:12px">If you did not request this code, you can ignore this email.</p>
        </div>`,
    });
  } catch (e) {
    console.error('[otp] email send failed:', e instanceof Error ? e.message : e);
    throw new OtpDeliveryError('Could not send email');
  }
  return { provider: 'smtp' };
}
