/**
 * SMS OTP delivery for Indian numbers.
 *
 * Provider is chosen by OTP_SMS_PROVIDER (fast2sms | msg91 | twilio | mock) or,
 * if unset, the first one whose credentials are configured in that order.
 * In production there is no silent console fallback: if nothing is configured
 * the send fails, so a misconfigured deploy cannot hand out codes via logs.
 *
 * India requires DLT registration for A2P SMS. Fast2SMS's OTP route and MSG91's
 * OTP template use pre-approved / registered templates.
 */
export type SmsProvider = 'fast2sms' | 'msg91' | 'twilio' | 'mock';

export class OtpDeliveryError extends Error {
  statusCode = 502;
}

function configured(): SmsProvider | null {
  const forced = process.env.OTP_SMS_PROVIDER?.trim().toLowerCase() as SmsProvider | undefined;
  if (forced) return forced;
  if (process.env.FAST2SMS_API_KEY || process.env.SMS_SERVICE_AUTHORIZATION_KEY) return 'fast2sms';
  if (process.env.MSG91_AUTH_KEY || process.env.MSG91_API_KEY) return 'msg91';
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
    return 'twilio';
  }
  return null;
}

/**
 * The provider's own error code and message, for the server log only (never sent to the client).
 * Fast2SMS answers e.g. `{ return: false, status_code: 996, message: "Before using OTP SMS API, complete KYC." }`
 * with HTTP 200 or 400, so the HTTP status alone does not say what is wrong. The mobile number and
 * code are masked in case a provider echoes them back.
 */
export function providerReason(body: unknown, mobile: string, otp: string): string {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const code = b.status_code ?? b.code;
  const raw = Array.isArray(b.message) ? b.message.join('; ') : b.message;
  let msg = typeof raw === 'string' ? raw : raw != null ? JSON.stringify(raw) : '';
  for (const secret of [mobile, otp]) if (secret) msg = msg.split(secret).join('***');
  msg = msg.slice(0, 200);
  return [code != null ? `code ${String(code)}` : '', msg].filter(Boolean).join(': ') || 'no details in response';
}

async function viaFast2sms(mobile: string, otp: string) {
  const key = process.env.FAST2SMS_API_KEY || process.env.SMS_SERVICE_AUTHORIZATION_KEY || '';
  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: { authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ route: 'otp', variables_values: otp, numbers: mobile }),
    signal: AbortSignal.timeout(8000),
  });
  const j = (await res.json().catch(() => ({}))) as { return?: boolean; message?: unknown };
  if (!res.ok || j.return !== true) {
    // Common codes: 412 bad key, 432 key IP-restricted, 416 low balance, 996 KYC pending,
    // 999 first ₹100 recharge missing, 990 old API (see docs.fast2sms.com/reference/error-code-list).
    throw new OtpDeliveryError(`Fast2SMS rejected the request (HTTP ${res.status}, ${providerReason(j, mobile, otp)})`);
  }
}

async function viaMsg91(mobile: string, otp: string) {
  const key = process.env.MSG91_AUTH_KEY || process.env.MSG91_API_KEY || '';
  const template = process.env.MSG91_OTP_TEMPLATE_ID || process.env.MSG91_TEMPLATE_ID || '';
  const qs = new URLSearchParams({
    template_id: template,
    mobile: `91${mobile}`,
    otp,
    otp_length: String(otp.length),
    otp_expiry: '5',
  });
  const res = await fetch(`https://control.msg91.com/api/v5/otp?${qs}`, {
    method: 'POST',
    headers: { authkey: key, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  const j = (await res.json().catch(() => ({}))) as { type?: string };
  if (!res.ok || j.type !== 'success') {
    throw new OtpDeliveryError(`MSG91 rejected the request (HTTP ${res.status}, ${providerReason(j, mobile, otp)})`);
  }
}

async function viaTwilio(mobile: string, otp: string) {
  const twilio = (await import('twilio')).default(
    process.env.TWILIO_ACCOUNT_SID as string,
    process.env.TWILIO_AUTH_TOKEN as string
  );
  await twilio.messages.create({
    body: `${otp} is your KisaanMela verification code. Valid for 5 minutes. Do not share it with anyone.`,
    from: process.env.TWILIO_PHONE_NUMBER as string,
    to: `+91${mobile}`,
  });
}

/**
 * Send a free-text notification SMS (non-OTP) to a seller.
 * Uses Fast2SMS Quick route (no DLT template needed for internal notifications).
 * Fire-and-forget — never throws; logs errors server-side only.
 * `mobile` is a 10-digit Indian number.
 */
export async function sendNotificationSms(mobile: string, message: string): Promise<void> {
  const key = process.env.FAST2SMS_API_KEY || process.env.SMS_SERVICE_AUTHORIZATION_KEY || '';
  if (!key) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[KisaanMela SMS mock] notification to ${mobile}: ${message}`);
    }
    return;
  }
  try {
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: { authorization: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        route: 'q',
        message: message.slice(0, 160),
        numbers: mobile,
        flash: 0,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const j = (await res.json().catch(() => ({}))) as { return?: boolean; message?: unknown };
    if (!res.ok || j.return !== true) {
      console.error(`[lead-sms] Fast2SMS notification failed (HTTP ${res.status}): ${providerReason(j, mobile, '')}`);
    }
  } catch (e) {
    console.error('[lead-sms] SMS notification error:', e instanceof Error ? e.message : e);
  }
}

/** `mobile` is the normalised 10-digit number. */
export async function sendOtpSms(mobile: string, otp: string): Promise<{ provider: SmsProvider }> {
  const provider = configured();

  if (!provider || provider === 'mock') {
    if (process.env.NODE_ENV === 'production') {
      throw new OtpDeliveryError('SMS provider is not configured');
    }
    console.info(`[KisaanMela SMS mock] OTP for ${mobile}: ${otp}`);
    return { provider: 'mock' };
  }

  try {
    if (provider === 'fast2sms') await viaFast2sms(mobile, otp);
    else if (provider === 'msg91') await viaMsg91(mobile, otp);
    else await viaTwilio(mobile, otp);
  } catch (e) {
    console.error(`[otp] SMS via ${provider} failed:`, e instanceof Error ? e.message : e);
    throw e instanceof OtpDeliveryError ? e : new OtpDeliveryError('Could not send SMS');
  }
  return { provider };
}
