import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import { Event } from '@/lib/models/CMSModels';
import { requireAdmin } from '@/lib/auth/guard';
import { clampInt, escapeRegex, scalar, safeSort, stripMongoOperators } from '@/lib/security/input';

// GET /api/cms/events - Get all events (MongoDB `events` collection)
export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const { searchParams } = new URL(request.url);
    const filters = searchParams.get('filters') || '{}';
    const sort = searchParams.get('sort') || 'date:desc';
    const page = clampInt(searchParams.get('pagination[page]'), 1, 1, 10_000);
    const pageSize = clampInt(searchParams.get('pagination[pageSize]'), 10, 1, 100);

    let filterObj: Record<string, unknown> = {};
    try {
      filterObj = JSON.parse(filters);
    } catch {
      /* use query params below */
    }

    const query: Record<string, unknown> = {};

    const status = searchParams.get('filters[status]');
    if (status) query.status = status;
    else if (scalar(filterObj.status) !== undefined) query.status = scalar(filterObj.status);

    const featured = searchParams.get('filters[featured]');
    if (featured !== null && featured !== '') query.featured = featured === 'true';
    if (typeof filterObj.featured === 'boolean') query.featured = filterObj.featured;

    const city = searchParams.get('filters[location][city]');
    if (city) query['location.city'] = new RegExp(escapeRegex(city.slice(0, 100)), 'i');
    else if (typeof filterObj['location.city'] === 'string') query['location.city'] = filterObj['location.city'];

    const sortObj = safeSort(sort, ['date', 'endDate', 'title', 'createdAt', 'updatedAt', 'featured'], { date: -1 });

    const skip = (page - 1) * pageSize;

    const summary = searchParams.get('summary') === '1';
    const listProjection =
      'title slug description date endDate location image featured tags melaMeta status verification';

    let cursor = Event.find(query);
    if (summary) {
      cursor = cursor.select(listProjection);
    }
    const events = await cursor.sort(sortObj).skip(skip).limit(pageSize).lean();

    const total = await Event.countDocuments(query);

    return NextResponse.json({
      data: events,
      meta: {
        pagination: {
          page,
          pageSize,
          pageCount: Math.ceil(total / pageSize),
          total,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching events:', error);
    return NextResponse.json({ error: 'Failed to fetch events' }, { status: 500 });
  }
}

// POST /api/cms/events - Create new event
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await dbConnect();

    const body = await request.json();
    const { data } = body ?? {};

    if (!data || !data.title || !data.description || !data.date) {
      return NextResponse.json(
        { error: 'Title, description, and date are required' },
        { status: 400 },
      );
    }

    const createSlug = (text: string) =>
      text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');

    const eventData = {
      ...stripMongoOperators(data),
      slug: data.slug || createSlug(data.title),
    };

    const newEvent = new Event(eventData);
    await newEvent.save();

    return NextResponse.json({ data: newEvent }, { status: 201 });
  } catch (error) {
    console.error('Error creating event:', error);
    return NextResponse.json({ error: 'Failed to create event' }, { status: 500 });
  }
}
