const crypto = require('crypto');
const {
  verifyRazorpaySignature,
  getRazorpay,
  PaymentsNotConfiguredError,
} = require('../lib/razorpay');

const sign = (secret, orderId, paymentId) =>
  crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

describe('lib/razorpay', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  describe('when RAZORPAY_KEY_SECRET is unset', () => {
    beforeEach(() => {
      delete process.env.RAZORPAY_KEY_SECRET;
      process.env.RAZORPAY_KEY_ID = 'rzp_test_id';
    });

    test('refuses to verify instead of accepting an empty-key signature', () => {
      const forged = sign('', 'order_1', 'pay_1');
      expect(() => verifyRazorpaySignature('order_1', 'pay_1', forged)).toThrow(PaymentsNotConfiguredError);
    });

    test('treats a whitespace-only secret as unset', () => {
      process.env.RAZORPAY_KEY_SECRET = '   ';
      expect(() => verifyRazorpaySignature('order_1', 'pay_1', 'x')).toThrow(PaymentsNotConfiguredError);
    });

    test('will not build a client', () => {
      expect(() => getRazorpay()).toThrow(PaymentsNotConfiguredError);
    });
  });

  describe('when configured', () => {
    beforeEach(() => {
      process.env.RAZORPAY_KEY_SECRET = 'test_secret';
      process.env.RAZORPAY_KEY_ID = 'rzp_test_id';
    });

    test('accepts the genuine signature', () => {
      expect(verifyRazorpaySignature('order_1', 'pay_1', sign('test_secret', 'order_1', 'pay_1'))).toBe(true);
    });

    test('rejects a signature made with another key, including the empty key', () => {
      expect(verifyRazorpaySignature('order_1', 'pay_1', sign('other', 'order_1', 'pay_1'))).toBe(false);
      expect(verifyRazorpaySignature('order_1', 'pay_1', sign('', 'order_1', 'pay_1'))).toBe(false);
    });

    test('rejects a genuine signature replayed for a different order or payment', () => {
      const good = sign('test_secret', 'order_1', 'pay_1');
      expect(verifyRazorpaySignature('order_2', 'pay_1', good)).toBe(false);
      expect(verifyRazorpaySignature('order_1', 'pay_2', good)).toBe(false);
    });

    test('rejects missing, empty, non-string or wrong-length signatures', () => {
      expect(verifyRazorpaySignature('order_1', 'pay_1', '')).toBe(false);
      expect(verifyRazorpaySignature('order_1', 'pay_1', undefined)).toBe(false);
      expect(verifyRazorpaySignature('order_1', 'pay_1', ['a'])).toBe(false);
      expect(verifyRazorpaySignature('order_1', 'pay_1', 'abc')).toBe(false);
      expect(verifyRazorpaySignature('', 'pay_1', sign('test_secret', '', 'pay_1'))).toBe(false);
    });

    test('builds a client', () => {
      expect(getRazorpay()).toBeTruthy();
    });
  });
});
