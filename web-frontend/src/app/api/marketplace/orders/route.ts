import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { Order, Product } from '@/lib/models/MarketplaceModels';
import PaymentService from '@/lib/services/PaymentService';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { clampInt } from '@/lib/security/input';

const PAYMENT_METHODS = ['upi', 'wallet', 'cod', 'bank_transfer'] as const;
const MAX_ITEMS = 50;
const MAX_QTY = 10_000;

function str(v: unknown, max: number) {
  return typeof v === 'string' ? v.trim().slice(0, max) : undefined;
}

// POST /api/marketplace/orders - Create order (and Razorpay order) for the signed-in buyer
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 30, windowMs: 60 * 60 * 1000, prefix: 'orders:create' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await connectDB();

    const body = await request.json().catch(() => null);
    const items = Array.isArray(body?.items) ? body.items : [];
    const paymentMethod = PAYMENT_METHODS.includes(body?.paymentMethod) ? body.paymentMethod : 'cod';
    const sa = body?.shippingAddress && typeof body.shippingAddress === 'object' ? body.shippingAddress : {};
    const shippingAddress = {
      name: str(sa.name, 120),
      phone: str(sa.phone, 20),
      address: str(sa.address, 500),
      city: str(sa.city, 100),
      state: str(sa.state, 100),
      pincode: str(sa.pincode, 10),
    };

    if (items.length === 0) {
      return NextResponse.json({ success: false, error: 'No items in cart' }, { status: 400 });
    }
    if (items.length > MAX_ITEMS) {
      return NextResponse.json({ success: false, error: 'Too many items in one order' }, { status: 400 });
    }

    // Price every item from the database; never trust client prices or quantities.
    let totalAmount = 0;
    const orderItems: { productId: unknown; quantity: number; price: number; totalPrice: number }[] = [];
    const farmerIds = new Set<string>();

    for (const item of items) {
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
        return NextResponse.json({ success: false, error: 'Each item needs a whole-number quantity of at least 1' }, { status: 400 });
      }
      if (!mongoose.Types.ObjectId.isValid(item?.productId)) {
        return NextResponse.json({ success: false, error: 'Invalid product id' }, { status: 400 });
      }
      const product = await Product.findById(item.productId);
      if (!product) {
        return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
      }
      if (product.quantity < quantity) {
        return NextResponse.json({ success: false, error: `Insufficient quantity for ${product.name}` }, { status: 400 });
      }
      const price = Number(product.price);
      const itemTotal = Math.round(price * quantity * 100) / 100;
      totalAmount += itemTotal;
      farmerIds.add(product.farmerId.toString());
      orderItems.push({ productId: product._id, quantity, price, totalPrice: itemTotal });
    }
    totalAmount = Math.round(totalAmount * 100) / 100;

    const orderId = `ORD${Date.now()}${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const order = new Order({
      orderId,
      buyerId: auth.user.id, // from the session, not the request body
      farmerId: Array.from(farmerIds)[0], // Primary farmer (simplified)
      items: orderItems,
      totalAmount,
      shippingAddress,
      paymentMethod,
      paymentStatus: 'pending',
    });
    await order.save();

    if (paymentMethod === 'upi' || paymentMethod === 'wallet') {
      const paymentOrder = await PaymentService.createOrder({
        orderId: order.orderId,
        amount: totalAmount,
        buyerId: auth.user.id,
        farmerId: Array.from(farmerIds)[0],
        description: `Order for ${orderItems.length} items`,
      });

      if (!paymentOrder.success) {
        return NextResponse.json({ success: false, error: 'Payment order creation failed' }, { status: 502 });
      }

      order.razorpayOrderId = paymentOrder.orderId;
      await order.save();

      return NextResponse.json({
        success: true,
        order,
        payment: {
          orderId: paymentOrder.orderId,
          amount: paymentOrder.amount,
          currency: paymentOrder.currency,
          key: paymentOrder.key,
        },
      });
    }

    return NextResponse.json({ success: true, order, message: 'Order created successfully' });
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json({ success: false, error: 'Failed to create order' }, { status: 500 });
  }
}

// GET /api/marketplace/orders - Orders where the signed-in user is the buyer or the farmer (admins: any)
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const as = searchParams.get('as'); // 'buyer' | 'farmer'
    const status = searchParams.get('status');
    const page = clampInt(searchParams.get('page'), 1, 1, 10_000);
    const limit = clampInt(searchParams.get('limit'), 50, 1, 100);

    const filter: Record<string, unknown> = {};
    if (auth.user.isAdmin) {
      const buyerId = searchParams.get('buyerId');
      const farmerId = searchParams.get('farmerId');
      if (buyerId && mongoose.Types.ObjectId.isValid(buyerId)) filter.buyerId = buyerId;
      if (farmerId && mongoose.Types.ObjectId.isValid(farmerId)) filter.farmerId = farmerId;
    } else if (as === 'farmer') {
      filter.farmerId = auth.user.id;
    } else if (as === 'buyer') {
      filter.buyerId = auth.user.id;
    } else {
      filter.$or = [{ buyerId: auth.user.id }, { farmerId: auth.user.id }];
    }
    if (status) filter.orderStatus = String(status).slice(0, 20);

    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('buyerId', 'name email mobile')
        .populate('farmerId', 'name email mobile')
        .populate('items.productId', 'name images price')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      orders,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit) || 1,
        total,
        hasNext: skip + orders.length < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch orders' }, { status: 500 });
  }
}
