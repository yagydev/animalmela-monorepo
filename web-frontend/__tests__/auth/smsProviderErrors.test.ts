/**
 * @jest-environment node
 */
import { OtpDeliveryError, providerReason, sendOtpSms } from '../../lib/auth/sms';

const MOBILE = '9876543210';
const OTP = '482913';

describe('SMS provider error logging', () => {
  const env = { ...process.env };
  let logged: string[];

  beforeEach(() => {
    process.env = { ...env, OTP_SMS_PROVIDER: 'fast2sms', FAST2SMS_API_KEY: 'test-key' };
    logged = [];
    jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(' '));
    });
  });
  afterEach(() => {
    process.env = env;
    jest.restoreAllMocks();
  });

  function fast2smsReplies(status: number, body: unknown) {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
    );
  }

  it("logs Fast2SMS's own code and message (KYC pending)", async () => {
    fast2smsReplies(200, { return: false, status_code: 996, message: 'Before using OTP SMS API, complete KYC.' });
    await expect(sendOtpSms(MOBILE, OTP)).rejects.toBeInstanceOf(OtpDeliveryError);
    expect(logged.join('\n')).toContain('code 996: Before using OTP SMS API, complete KYC.');
    expect(logged.join('\n')).toContain('HTTP 200');
  });

  it('logs the code for a bad API key', async () => {
    fast2smsReplies(401, { return: false, status_code: 412, message: 'Invalid Authentication, Check Authorization Key' });
    await expect(sendOtpSms(MOBILE, OTP)).rejects.toBeInstanceOf(OtpDeliveryError);
    expect(logged.join('\n')).toContain('HTTP 401, code 412: Invalid Authentication');
  });

  it('never logs the mobile number, the code or the API key', async () => {
    fast2smsReplies(400, { return: false, status_code: 411, message: [`Invalid Numbers ${MOBILE}`, `otp ${OTP}`] });
    await expect(sendOtpSms(MOBILE, OTP)).rejects.toBeInstanceOf(OtpDeliveryError);
    const out = logged.join('\n');
    expect(out).toContain('code 411');
    expect(out).not.toContain(MOBILE);
    expect(out).not.toContain(OTP);
    expect(out).not.toContain('test-key');
  });

  it('still succeeds when Fast2SMS accepts the request', async () => {
    fast2smsReplies(200, { return: true, request_id: 'abc', message: ['SMS sent successfully.'] });
    await expect(sendOtpSms(MOBILE, OTP)).resolves.toEqual({ provider: 'fast2sms' });
    expect(logged).toEqual([]);
  });

  it('handles a reply with no details', () => {
    expect(providerReason(null, MOBILE, OTP)).toBe('no details in response');
  });
});
