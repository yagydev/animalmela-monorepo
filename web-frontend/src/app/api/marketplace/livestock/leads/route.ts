import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import LivestockLead from '@/lib/models/LivestockLead';
import mongoose from 'mongoose';
import { checkRateLimit } from '@/lib/rateLimit';
import { optionalUser } from '@/lib/auth/guard';
import { sendNotificationSms } from '@/lib/auth/sms';

/** POST /api/marketplace/livestock/leads */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 10, windowMs: 60 * 60 * 1000, prefix: 'livestock:lead' });
  if (limited) return limited;

  try {
    await dbConnect();
    const body = await request.json();
    const { listingId, buyerName, buyerPhone, buyerMessage, buyWithin, source } = body;

    if (!listingId || !buyerName || !buyerPhone) {
      return NextResponse.json(
        { success: false, error: 'listingId, buyerName and buyerPhone are required' },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(listingId)) {
      return NextResponse.json({ success: false, error: 'Invalid listingId' }, { status: 400 });
    }

    const listing = await MarketplaceListing.findOne({
      _id: listingId,
      category: 'livestock',
      status: 'approved'
    }).lean();

    if (!listing) {
      return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    }

    const me = await optionalUser(request);
    const authBuyer = { id: me?.id };

    const lead = await LivestockLead.create({
      listingId: new mongoose.Types.ObjectId(listingId),
      sellerId: listing.sellerId,
      sellerPhone: listing.sellerPhone || '',
      buyerId: authBuyer.id,
      buyerName: String(buyerName).slice(0, 120),
      buyerPhone: String(buyerPhone).replace(/\s/g, '').slice(0, 20),
      buyerMessage: buyerMessage ? String(buyerMessage).slice(0, 2000) : undefined,
      status: 'new',
      buyWithin: ['15d', '30d', 'later'].includes(buyWithin) ? buyWithin : undefined,
      source: ['web', 'whatsapp', 'mela', 'referral', 'social', 'vet'].includes(source) ? source : 'web'
    });

    // Fire-and-forget SMS to seller — never blocks the response
    const sellerPhone = (listing as { sellerPhone?: string }).sellerPhone;
    if (sellerPhone && /^\d{10}$/.test(sellerPhone.replace(/\s/g, ''))) {
      const price = (listing as { price?: number }).price;
      const name = (listing as { name?: string }).name;
      const smsText = `KisaanMela: New buyer enquiry for your ${name ?? 'listing'}${price ? ` (₹${Number(price).toLocaleString('en-IN')})` : ''}. Buyer: ${String(buyerName).slice(0, 40)}, ${String(buyerPhone).replace(/\s/g, '')}. Open the app to respond.`;
      void sendNotificationSms(sellerPhone.replace(/\s/g, ''), smsText);
    }

    return NextResponse.json(
      {
        success: true,
        data: { id: lead._id, status: lead.status },
        message: 'Interest recorded. The seller may contact you on WhatsApp or phone.'
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Livestock lead error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create lead' }, { status: 500 });
  }
}
