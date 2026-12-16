import type { NextRequest } from 'next/server';
import { POST as report } from '../../../[category]/[id]/report/route';

export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return report(request, { params: params.then(({ id }) => ({ id, category: 'livestock' })) });
}
