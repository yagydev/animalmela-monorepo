import { NextRequest, NextResponse } from 'next/server';
import { publicContent } from '@/lib/editorial';
import dbConnect from '@/lib/dbConnect';
import { escapeRegex } from '@/lib/security/input';
import { NewsUpdate } from '@/lib/models/CMSModels';

/**
 * GET /api/news
 *   ?category=policy|market|technology|agriculture|livestock|export|farmer-stories|events
 *   ?featured=true
 *   ?q=search+term
 *   ?limit=20 (default 20, max 50)
 *   ?page=1
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    const { searchParams } = request.nextUrl;

    const category = searchParams.get('category')?.trim();
    const featured  = searchParams.get('featured');
    const q         = searchParams.get('q')?.trim();
    const limit     = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));
    const page      = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const skip      = (page - 1) * limit;

    type RegexCond = { $regex: string; $options: string };
    type NewsListFilter = {
      status: string;
      category?: string;
      featured?: boolean;
      $or?: Array<{ title?: RegexCond; excerpt?: RegexCond; tags?: RegexCond }>;
    };

    const filter: NewsListFilter = { ...publicContent() };

    if (category) filter.category = category;
    if (featured === 'true') filter.featured = true;
    if (q) {
      const safe = escapeRegex(q.slice(0, 100));
      filter.$or = [
        { title:   { $regex: safe, $options: 'i' } },
        { excerpt: { $regex: safe, $options: 'i' } },
        { tags:    { $regex: safe, $options: 'i' } },
      ];
    }

    const [articles, total] = await Promise.all([
      NewsUpdate.find(filter)
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('title slug excerpt author.name category tags image featured publishedAt readTime source checkedOn views')
        .lean(),
      NewsUpdate.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        articles,
        total,
        page,
        pages: Math.ceil(total / limit),
        limit,
      },
    });
  } catch (error) {
    console.error('News API error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load news' }, { status: 500 });
  }
}
