import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { requireAdmin } from '@/lib/auth/guard';
import { Requests } from '@/lib/marketplace/requests';
import { NewsUpdate, Event } from '@/lib/models/CMSModels';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import LivestockLead from '@/lib/models/LivestockLead';
import { publicContent } from '@/lib/editorial';
import { SCHEME_GUIDES, isGuideStale } from '@/lib/schemes/schemeGuides';
import { indiaDay } from '@/lib/mandi';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin.ok) return admin.response;
  try {
    await dbConnect();
    const db = mongoose.connection.db!;
    const first = indiaDay(Date.now() - 29 * 86400000);
    const recent = { createdAt: { $gte: new Date(first + 'T00:00:00+05:30') } };
    const bookings = db.collection('equipment_bookings');
    const [
      requests,
      replies,
      wins,
      leads,
      responded,
      rentals,
      confirmed,
      completed,
      counts,
      pending,
      news,
      guides,
      events,
      watches,
    ] = await Promise.all([
      Requests.countDocuments(recent),
      Requests.countDocuments({ ...recent, 'offers.0': { $exists: true } }),
      Requests.countDocuments({ ...recent, winner: { $exists: true } }),
      LivestockLead.countDocuments({ ...recent, status: { $ne: 'spam' } }),
      LivestockLead.countDocuments({ ...recent, status: { $in: ['contacted', 'closed'] } }),
      bookings.countDocuments(recent),
      bookings.countDocuments({ ...recent, status: 'confirmed' }),
      bookings.countDocuments({ ...recent, status: 'completed' }),
      db
        .collection('service_counts')
        .aggregate([
          { $match: { day: { $gte: first } } },
          { $group: { _id: '$metric', total: { $sum: '$count' } } },
        ])
        .toArray(),
      MarketplaceListing.countDocuments({ status: 'pending' }),
      NewsUpdate.countDocuments(publicContent()),
      db.collection('cropguides').countDocuments(publicContent()),
      Event.countDocuments({ status: 'published' }),
      db.collection('mandi_watches').countDocuments(),
    ]);
    const usage = Object.fromEntries(counts.map((c) => [c._id, c.total]));
    const ratio = (a: number, b: number) => (b ? Math.round((a * 100) / b) + '%' : 'No data');
    return NextResponse.json(
      {
        first,
        recent: {
          'Buyer requests': requests,
          'Received a quote': ratio(replies, requests),
          'Agreed prices': wins,
          'Non-spam livestock leads': leads,
          'Contacted or closed': ratio(responded, leads),
          'Rental requests': rentals,
          'Currently confirmed': confirmed,
          'Completed rentals': completed,
          'Guide matches': usage.matched || 0,
          'Assistant referrals or no match': usage.unanswered || 0,
          'Match rate': ratio(usage.matched || 0, (usage.matched || 0) + (usage.unanswered || 0)),
          'Forecast lookups': usage.forecast || 0,
          'Equipment searches': usage.rentalSearch || 0,
          'Mandi searches': usage.mandiSearch || 0,
        },
        current: {
          'Pending listings': pending,
          'Published news': news,
          'Published crop guides': guides,
          'Published events': events,
          'Saved mandi targets': watches,
          'Scheme guides due for review': SCHEME_GUIDES.filter((g) => isGuideStale(g)).length,
        },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'Metrics unavailable' }, { status: 503 });
  }
}
