const crypto = require('crypto');
const Razorpay = require('razorpay');

/**
 * Razorpay helpers that fail closed.
 *
 * Before this module the routes built the client and checked signatures with
 * `process.env.RAZORPAY_KEY_SECRET || ''`. With the secret unset, anyone could compute a
 * "valid" signature with an empty HMAC key and mark orders paid. Now a missing secret is
 * an error, and signatures are compared in constant time.
 */

class PaymentsNotConfiguredError extends Error {
  constructor(message = 'Payments are not configured') {
    super(message);
    this.name = 'PaymentsNotConfiguredError';
  }
}

function getRazorpaySecret() {
  const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!secret) throw new PaymentsNotConfiguredError();
  return secret;
}

let client = null;
let clientKey = '';

function getRazorpay() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const secret = getRazorpaySecret();
  if (!keyId) throw new PaymentsNotConfiguredError();
  if (!client || clientKey !== `${keyId}:${secret}`) {
    client = new Razorpay({ key_id: keyId, key_secret: secret });
    clientKey = `${keyId}:${secret}`;
  }
  return client;
}

/**
 * True only for a non-empty signature that matches HMAC-SHA256(`${orderId}|${paymentId}`)
 * under RAZORPAY_KEY_SECRET. Throws PaymentsNotConfiguredError when the secret is unset.
 */
function verifyRazorpaySignature(orderId, paymentId, signature) {
  const secret = getRazorpaySecret();
  if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v.length > 0)) {
    return false;
  }
  const expected = Buffer.from(
    crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'),
    'utf8'
  );
  const given = Buffer.from(signature, 'utf8');
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

module.exports = {
  PaymentsNotConfiguredError,
  getRazorpay,
  getRazorpaySecret,
  verifyRazorpaySignature,
};
