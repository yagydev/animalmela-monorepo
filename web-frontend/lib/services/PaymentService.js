const Razorpay = require('razorpay');
const crypto = require('crypto');

/** Mock payments are a local-development convenience only; never in production. */
const mockAllowed = () => process.env.NODE_ENV !== 'production';

/** Rupees -> integer paise (avoids float artefacts like 499.99 * 100 = 49998.99…). */
const toPaise = (amount) => Math.round(Number(amount) * 100);

class PaymentService {
  constructor() {
    // Only initialize Razorpay if keys are available
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      this.razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
    } else {
      console.warn('Razorpay keys not configured, payment service will use mock mode');
      this.razorpay = null;
    }
  }

  // Create Razorpay order
  async createOrder(orderData) {
    try {
      if (!this.razorpay) {
        if (!mockAllowed()) {
          return { success: false, error: 'Payments are not configured' };
        }
        // Mock order for development
        return {
          success: true,
          orderId: `mock_${Date.now()}`,
          amount: toPaise(orderData.amount),
          currency: 'INR',
          key: 'mock_key',
          mock: true
        };
      }

      const options = {
        amount: toPaise(orderData.amount), // Razorpay expects integer paise
        currency: 'INR',
        receipt: orderData.orderId,
        payment_capture: 1,
        notes: {
          buyerId: orderData.buyerId,
          farmerId: orderData.farmerId,
          description: orderData.description || 'Farm produce purchase'
        }
      };

      const order = await this.razorpay.orders.create(options);
      return {
        success: true,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        key: process.env.RAZORPAY_KEY_ID
      };
    } catch (error) {
      console.error('Razorpay order creation failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Verify payment signature
  verifyPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature) {
    try {
      if (!this.razorpay) {
        if (!mockAllowed()) {
          return { success: false, message: 'Payments are not configured' };
        }
        // Mock verification for development
        return {
          success: true,
          message: 'Payment verified successfully (mock mode)',
          mock: true
        };
      }

      const body = razorpayOrderId + '|' + razorpayPaymentId;
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(body.toString())
        .digest('hex');

      const a = Buffer.from(expectedSignature, 'hex');
      const b = Buffer.from(String(razorpaySignature || ''), 'hex');
      const isValid = a.length === b.length && crypto.timingSafeEqual(a, b);
      
      return {
        success: isValid,
        message: isValid ? 'Payment verified successfully' : 'Payment verification failed'
      };
    } catch (error) {
      console.error('Payment verification error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Capture payment
  async capturePayment(paymentId, amount) {
    try {
      if (!this.razorpay) {
        if (!mockAllowed()) return { success: false, error: 'Payments are not configured' };
        // Mock capture for development
        return {
          success: true,
          capture: { id: paymentId, amount: amount * 100, mock: true }
        };
      }

      const capture = await this.razorpay.payments.capture(
        paymentId,
        toPaise(amount),
        'INR'
      );
      
      return {
        success: true,
        capture
      };
    } catch (error) {
      console.error('Payment capture failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Refund payment
  async refundPayment(paymentId, amount, reason = 'Refund requested') {
    try {
      if (!this.razorpay) {
        if (!mockAllowed()) return { success: false, error: 'Payments are not configured' };
        // Mock refund for development
        return {
          success: true,
          refund: { id: `refund_${Date.now()}`, amount: amount * 100, mock: true }
        };
      }

      const refund = await this.razorpay.payments.refund(paymentId, {
        amount: toPaise(amount),
        notes: {
          reason: reason
        }
      });

      return {
        success: true,
        refund
      };
    } catch (error) {
      console.error('Refund failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Generate UPI payment link
  generateUPILink(amount, description, merchantId) {
    const upiId = process.env.UPI_ID || 'kisaanmela@paytm';
    const transactionId = `TXN${Date.now()}`;
    
    const q = new URLSearchParams({ pa: upiId, pn: 'Kisaanmela', am: String(amount), cu: 'INR', tn: String(description || ''), tr: transactionId });
    const upiLink = `upi://pay?${q.toString()}`;
    
    return {
      success: true,
      upiLink,
      transactionId,
      qrCode: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`
    };
  }
}

module.exports = new PaymentService();