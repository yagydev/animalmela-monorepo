import { NextApiRequest, NextApiResponse } from 'next';
import { Cart, Order, Listing, User } from '@/models';
import connectDB from '@/lib/mongodb';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getRazorpay, verifyRazorpaySignature, PaymentsNotConfiguredError } from '@/lib/razorpay';

// Connect to database
connectDB();

// Middleware to authenticate user
const authenticateUser = (req: NextApiRequest) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    throw new Error('No token provided');
  }
  
  const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;
  return decoded.userId;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { method } = req;
  const { checkout } = req.query;
  
  try {
    const userId = authenticateUser(req);
    
    switch (method) {
      case 'POST':
        if (checkout && checkout[0] === 'create-order') {
          return await createCheckoutOrder(req, res, userId);
        } else if (checkout && checkout[0] === 'place-order') {
          return await placeOrder(req, res, userId);
        } else if (checkout && checkout[0] === 'verify-payment') {
          return await verifyPayment(req, res, userId);
        }
        break;
        
      default:
        res.setHeader('Allow', ['POST']);
        res.status(405).json({ success: false, error: `Method ${method} not allowed` });
    }
  } catch (error: any) {
    console.error('Checkout API error:', error);
    res.status(401).json({ success: false, error: error.message });
  }
}

// @desc    Create checkout order (prepare for payment)
// @route   POST /api/checkout/create-order
// @access  Private
async function createCheckoutOrder(req: NextApiRequest, res: NextApiResponse, userId: string) {
  try {
    const { shippingAddress, paymentMethod } = req.body;
    
    if (!shippingAddress || !paymentMethod) {
      return res.status(400).json({
        success: false,
        error: 'Shipping address and payment method are required'
      });
    }
    
    // Get user's cart
    const cart = await Cart.findOne({ userId }).populate('items.listingId');
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Cart is empty'
      });
    }
    
    // Validate all items are still available
    const validatedItems = [];
    let totalAmount = 0;
    
    for (const item of cart.items) {
      const listing = item.listingId as any;
      
      if (!listing || listing.status !== 'active') {
        return res.status(400).json({
          success: false,
          error: `Item "${listing?.title || 'Unknown'}" is no longer available`
        });
      }
      
      if (item.quantity < listing.minimumOrder) {
        return res.status(400).json({
          success: false,
          error: `Minimum order quantity for "${listing.title}" is ${listing.minimumOrder}`
        });
      }
      
      validatedItems.push({
        listingId: listing._id,
        sellerId: listing.sellerId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice
      });
      
      totalAmount += item.totalPrice;
    }
    
    // Create order summary
    const orderSummary = {
      userId,
      items: validatedItems,
      totalAmount,
      shippingCost: 0, // Calculate based on location
      paymentMethod,
      shippingAddress,
      status: 'pending',
      paymentStatus: 'pending'
    };
    
    res.status(200).json({
      success: true,
      orderSummary,
      message: 'Order summary created successfully'
    });
  } catch (error) {
    console.error('Create checkout order error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
}

// @desc    Place order and process payment
// @route   POST /api/checkout/place-order
// @access  Private
async function placeOrder(req: NextApiRequest, res: NextApiResponse, userId: string) {
  try {
    const { shippingAddress, paymentMethod, orderItems } = req.body;
    
    if (!shippingAddress || !paymentMethod || !orderItems) {
      return res.status(400).json({
        success: false,
        error: 'Shipping address, payment method, and order items are required'
      });
    }
    
    // Get user details
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }
    
    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ success: false, error: 'Order items are required' });
    }

    // Fail before creating any order if online payment can't be taken.
    let razorpay = null;
    if (paymentMethod === 'razorpay') {
      try {
        razorpay = getRazorpay();
      } catch (err) {
        if (err instanceof PaymentsNotConfiguredError) {
          return res.status(503).json({ success: false, error: 'Online payments are not available right now' });
        }
        throw err;
      }
    }

    // Price every item from the listing, never from the request body.
    const pricedItems = [];
    for (const item of orderItems) {
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ success: false, error: 'Each item needs a whole-number quantity of at least 1' });
      }
      if (!mongoose.isValidObjectId(item?.listingId)) {
        return res.status(400).json({ success: false, error: 'Invalid listing id' });
      }
      const listing = await Listing.findById(item.listingId);
      if (!listing) {
        return res.status(404).json({
          success: false,
          error: `Listing ${item.listingId} not found`
        });
      }
      const unitPrice = Number(listing.price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        return res.status(400).json({ success: false, error: `Listing ${item.listingId} has no valid price` });
      }
      pricedItems.push({ listing, quantity, unitPrice, totalPrice: unitPrice * quantity });
    }

    // Create individual orders for each seller
    const orders = [];
    let totalOrderValue = 0;

    for (const { listing, quantity, unitPrice, totalPrice } of pricedItems) {
      const orderData = {
        listingId: listing._id,
        buyerId: userId,
        sellerId: listing.sellerId,
        quantity,
        unitPrice,
        amount: totalPrice,
        shippingCost: 0, // Calculate based on distance
        totalAmount: totalPrice,
        status: 'pending',
        paymentStatus: 'pending',
        paymentMethod,
        shippingAddress,
        notes: ''
      };
      
      const order = await Order.create(orderData);
      orders.push(order);
      totalOrderValue += totalPrice;
    }
    
    // Process payment based on method
    let paymentResult = null;
    
    if (paymentMethod === 'cash_on_delivery') {
      paymentResult = {
        success: true,
        method: 'cash_on_delivery',
        message: 'Order placed successfully. Payment will be collected on delivery.'
      };
    } else if (paymentMethod === 'upi' || paymentMethod === 'bank_transfer') {
      // For UPI/Bank transfer, create payment instructions
      paymentResult = {
        success: true,
        method: paymentMethod,
        instructions: 'Please complete the payment and upload the receipt to confirm your order.',
        message: 'Order placed successfully. Please complete payment to confirm.'
      };
    } else if (paymentMethod === 'razorpay') {
      // Create Razorpay order
      const razorpayOrder = await razorpay.orders.create({
        amount: Math.round(totalOrderValue * 100), // Convert to paise
        currency: 'INR',
        receipt: `order_${Date.now()}`,
        notes: {
          userId,
          orderIds: orders.map(o => o._id).join(',')
        }
      });
      // Remember which Razorpay order pays for these orders, so verify-payment can check it.
      await Order.updateMany(
        { _id: { $in: orders.map(o => o._id) } },
        { razorpayOrderId: razorpayOrder.id }
      );
      
      paymentResult = {
        success: true,
        method: 'razorpay',
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        message: 'Payment gateway initialized successfully'
      };
    }
    
    // Clear cart after successful order placement
    await Cart.findOneAndUpdate(
      { userId },
      { items: [], totalAmount: 0, itemCount: 0 }
    );
    
    res.status(201).json({
      success: true,
      orders: orders.map(order => ({
        _id: order._id,
        listingId: order.listingId,
        quantity: order.quantity,
        totalAmount: order.totalAmount,
        status: order.status,
        paymentStatus: order.paymentStatus
      })),
      paymentResult,
      message: 'Orders placed successfully'
    });
  } catch (error) {
    console.error('Place order error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
}

// @desc    Verify payment and update order status
// @route   POST /api/checkout/verify-payment
// @access  Private
async function verifyPayment(req: NextApiRequest, res: NextApiResponse, userId: string) {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, orderIds } = req.body;
    
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !orderIds) {
      return res.status(400).json({
        success: false,
        error: 'Payment verification details are required'
      });
    }

    const orderIdArray: string[] = Array.isArray(orderIds) ? orderIds : [orderIds];
    if (orderIdArray.length === 0 || !orderIdArray.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ success: false, error: 'Invalid order ids' });
    }
    
    // Verify Razorpay signature (fails closed when RAZORPAY_KEY_SECRET is unset)
    let signatureOk = false;
    try {
      signatureOk = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    } catch (err) {
      if (err instanceof PaymentsNotConfiguredError) {
        return res.status(503).json({ success: false, error: 'Online payments are not available right now' });
      }
      throw err;
    }
    if (!signatureOk) {
      return res.status(400).json({
        success: false,
        error: 'Invalid payment signature'
      });
    }

    // The signed Razorpay order must be the one created for these orders, and they must be
    // this buyer's. Otherwise one small genuine payment could mark anyone's orders paid.
    const orders = await Order.find({ _id: { $in: orderIdArray }, buyerId: userId });
    const allMatch =
      orders.length === new Set(orderIdArray.map(String)).size &&
      orders.every((o: any) => o.paymentMethod === 'razorpay' && o.razorpayOrderId === razorpayOrderId);
    if (!allMatch) {
      return res.status(400).json({
        success: false,
        error: 'Payment does not match these orders'
      });
    }
    
    // Update order status (idempotent: already-paid orders are left alone)
    await Order.updateMany(
      { _id: { $in: orders.map((o: any) => o._id) }, paymentStatus: { $ne: 'paid' } },
      { paymentStatus: 'paid', status: 'confirmed', razorpayPaymentId }
    );
    const updatedOrders = await Order.find({ _id: { $in: orders.map((o: any) => o._id) } });
    
    res.status(200).json({
      success: true,
      message: 'Payment verified successfully',
      orders: updatedOrders.map(order => ({
        _id: order._id,
        status: order.status,
        paymentStatus: order.paymentStatus
      }))
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
}
