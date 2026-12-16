import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Order, Product, Analytics } from '@/lib/models/MarketplaceModels';
import PaymentService from '@/lib/services/PaymentService';
import { ownsOrAdmin, requireUser } from '@/lib/auth/guard';

/**
 * POST /api/marketplace/payment/verify
 *
 * Confirms a Razorpay payment for one of the caller's orders. Fixes:
 *  - the Razorpay order id in the signature must be the one stored on THIS order
 *    (before, a valid signature from any cheap order could mark any other order paid);
 *  - only the buyer (or an admin) can confirm;
 *  - idempotent: an order is marked paid and stock is decremented exactly once;
 *  - no "mock success" in production when Razorpay keys are missing (see PaymentService).
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await connectDB();

    const body = await request.json().catch(() => ({}));
    const razorpayOrderId = typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId : '';
    const razorpayPaymentId = typeof body.razorpayPaymentId === 'string' ? body.razorpayPaymentId : '';
    const razorpaySignature = typeof body.razorpaySignature === 'string' ? body.razorpaySignature : '';
    const orderId = typeof body.orderId === 'string' ? body.orderId : '';

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !orderId) {
      return NextResponse.json({ success: false, error: 'Missing payment details' }, { status: 400 });
    }

    const order = await Order.findOne({ orderId });
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }
    if (!ownsOrAdmin(auth.user, order.buyerId)) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }
    if (!order.razorpayOrderId || order.razorpayOrderId !== razorpayOrderId) {
      return NextResponse.json({ success: false, error: 'Payment does not belong to this order' }, { status: 400 });
    }

    const verification = PaymentService.verifyPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!verification.success) {
      return NextResponse.json({ success: false, error: 'Payment verification failed' }, { status: 400 });
    }

    // Atomically flip pending -> paid so concurrent/replayed calls can't double-apply stock changes.
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: 'paid' } },
      { $set: { paymentStatus: 'paid', orderStatus: 'confirmed', razorpayPaymentId } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      const current = await Order.findById(order._id);
      return NextResponse.json({ success: true, order: current, message: 'Payment already verified' });
    }

    for (const item of updated.items) {
      await Product.updateOne(
        { _id: item.productId, quantity: { $gte: item.quantity } },
        { $inc: { quantity: -item.quantity } }
      );
    }

    await new Analytics({
      type: 'purchase',
      userId: updated.buyerId,
      metadata: { source: 'marketplace', orderId: updated.orderId, amount: updated.totalAmount },
      value: updated.totalAmount,
    }).save();

    return NextResponse.json({ success: true, order: updated, message: 'Payment verified and order confirmed' });
  } catch (error) {
    console.error('Error verifying payment:', error);
    return NextResponse.json({ success: false, error: 'Failed to verify payment' }, { status: 500 });
  }
}
