import { NextRequest, NextResponse } from 'next/server';
import { marketplaceAI } from '../../../../../lib/services/marketplaceAI';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 20, windowMs: 60 * 60 * 1000, prefix: 'ai:generate' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const raw = await request.json();
    // Cap every text field: these strings are sent to a paid model API.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
      if (typeof v === 'string') body[k] = v.slice(0, 1000);
      else if (typeof v === 'number' || typeof v === 'boolean') body[k] = v;
      else if (v && typeof v === 'object' && JSON.stringify(v).length <= 4000) body[k] = v;
    }
    
    // Validate required fields
    const requiredFields = ['itemName', 'category', 'condition', 'price', 'location'];
    for (const field of requiredFields) {
      if (!body[field]) {
        return NextResponse.json(
          { success: false, error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    // Generate AI listing
    const aiResponse = await marketplaceAI.generateListing({
      itemName: body.itemName,
      category: body.category,
      condition: body.condition,
      price: body.price,
      quantity: body.quantity,
      location: body.location,
      brandBreedVariety: body.brandBreedVariety,
      conditionSummary: body.conditionSummary,
      specifications: body.specifications
    });

    // Generate SEO keywords
    const seoKeywords = await marketplaceAI.generateSEOKeywords({
      itemName: body.itemName,
      category: body.category,
      condition: body.condition,
      price: body.price,
      quantity: body.quantity,
      location: body.location,
      brandBreedVariety: body.brandBreedVariety,
      conditionSummary: body.conditionSummary,
      specifications: body.specifications
    });

    return NextResponse.json({
      success: true,
      data: {
        ...aiResponse,
        seoKeywords
      }
    });

  } catch (error) {
    console.error('AI Generation API Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to generate AI content' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'AI Generation endpoint. Use POST method with listing data.'
  }, { status: 405 });
}
