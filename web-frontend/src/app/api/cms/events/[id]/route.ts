import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { Event } from '@/lib/models/CMSModels';
import { requireAdmin } from '@/lib/auth/guard';
import { stripMongoOperators } from '@/lib/security/input';
import { sanitizeVerificationInput } from '@/lib/events/eventVerification';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await dbConnect();
    const raw = params.id;

    let doc = null;
    if (mongoose.isValidObjectId(raw)) {
      doc = await Event.findById(raw).lean();
    }
    if (!doc) {
      doc = await Event.findOne({ slug: raw }).lean();
    }

    if (!doc) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json({ data: doc });
  } catch (error) {
    console.error('CMS event GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch event' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await dbConnect();
    const body = await request.json();
    const data = stripMongoOperators(body?.data ?? body ?? {});
    delete (data as Record<string, unknown>)._id;

    // Verification is stamped server-side with who checked the event and when.
    if ('verification' in (data as Record<string, unknown>)) {
      try {
        (data as Record<string, unknown>).verification = sanitizeVerificationInput(
          (data as Record<string, unknown>).verification,
          auth.user.id
        );
      } catch (e) {
        return NextResponse.json({ error: (e as Error).message }, { status: 400 });
      }
    }

    const raw = params.id;
    let updated = null;

    if (mongoose.isValidObjectId(raw)) {
      updated = await Event.findByIdAndUpdate(raw, { $set: data }, { returnDocument: 'after' }).lean();
    }
    if (!updated) {
      updated = await Event.findOneAndUpdate({ slug: raw }, { $set: data }, { returnDocument: 'after' }).lean();
    }

    if (!updated) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error('CMS event PUT error:', error);
    return NextResponse.json({ error: 'Failed to update event' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await dbConnect();
    const raw = params.id;

    let res = null;
    if (mongoose.isValidObjectId(raw)) {
      res = await Event.findByIdAndDelete(raw).lean();
    }
    if (!res) {
      res = await Event.findOneAndDelete({ slug: raw }).lean();
    }

    if (!res) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Event deleted successfully' });
  } catch (error) {
    console.error('CMS event DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete event' }, { status: 500 });
  }
}
