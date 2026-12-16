import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { items, shippingAddress, paymentMethod, paymentDetails } = await request.json();

    if (!items || !shippingAddress || !paymentMethod) {
      return NextResponse.json(
        { success: false, error: 'Items, shipping address, and payment method are required' },
        { status: 400 }
      );
    }

    // Mock response for placing order
    const newOrder = {
      id: Date.now(),
      buyerId: 1,
      sellerId: 2,
      items,
      totalAmount: items.reduce((sum: number, item: any) => sum + item.totalPrice, 0),
      shippingAddress,
      paymentMethod,
      paymentDetails,
      status: 'pending',
      paymentStatus: 'pending',
      createdAt: new Date().toISOString()
    };

    return NextResponse.json({
      success: true,
      message: 'Order placed successfully',
      orders: [newOrder]
    });

  } catch (error) {
    console.error('Place order error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to place order' },
      { status: 500 }
    );
  }
}

// Farmers-market orders are not persisted yet, so there are none to list.
// Never return sample orders as if they were real.
export async function GET(_request: NextRequest) {
  return NextResponse.json({ success: true, data: [] });
}
