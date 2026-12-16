import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import { publicContent } from '@/lib/editorial';
import { Event, Vendor, Product, Organization, NewsUpdate } from '@/lib/models/CMSModels';

// Preserve the legacy single-collection query contract without publishing sample data.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const query = typeof body?.query === 'string' ? body.query.toLowerCase() : '';
  const collections = {
    eventCollection: [Event, { status: 'published' }, 'title slug date endDate location image description content organizer.name status featured tags verification.eventStatus verification.officialSourceUrl verification.lastVerifiedAt'],
    vendorCollection: [Vendor, { status: 'active', verified: true }, 'vendorName slug stallNumber productType description logo verified status'],
    productCollection: [Product, { status: 'active' }, 'name title slug description price currency unit category subcategory image gallery availability quality organic certifications tags status featured'],
    organizationCollection: [Organization, { status: 'active', verified: true }, 'name slug type description logo website status verified'],
    newsUpdateCollection: [NewsUpdate, publicContent(), 'title slug excerpt content author.name category tags image gallery status featured publishedAt views source checkedOn'],
  } as const;
  const key = (Object.keys(collections) as (keyof typeof collections)[]).find(k => query.includes(k.toLowerCase()));
  if (!key) return NextResponse.json({ errors: [{ message: 'Unsupported collection' }] }, { status: 400 });
  const [model, filter, fields] = collections[key];
  const limit = Math.min(100, Math.max(1, parseInt(body.variables?.limit, 10) || 10));
  try {
    await dbConnect();
    const items = await model.find(filter).select(fields + ' createdAt updatedAt -_id').sort({ updatedAt: -1 }).limit(limit).lean();
    return NextResponse.json({ data: { [key]: { items } } });
  } catch {
    return NextResponse.json({ errors: [{ message: 'Collection unavailable' }] }, { status: 503 });
  }
}
