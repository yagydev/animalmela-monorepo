import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { requireAdmin } from '@/lib/auth/guard';
import { draft } from '@/lib/editorial';
import { NewsUpdate } from '@/lib/models/CMSModels';

const transition = z.object({
  kind: z.enum(['workshop', 'news', 'crop', 'livestock']),
  slug: z
    .string()
    .min(1)
    .max(100),
  revision: z
    .number()
    .int()
    .nonnegative(),
  confirmedReview: z.boolean().optional(),
  action: z.enum(['review', 'approve', 'publish', 'archive', 'rollback'])
});
const save = z.object({
  action: z.literal('save'),
  revision: z
    .number()
    .int()
    .nonnegative(),
  content: draft
});
function collection(kind: string) {
  const names: Record<string, string> = { news: NewsUpdate.collection.name, crop: 'cropguides', livestock: 'livestockguides' };
  return mongoose.connection.collection(names[kind] ?? 'workshops');
}
function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const { searchParams: p } = req.nextUrl;
  const kind = p.get('kind'),
    slug = p.get('slug');
  if (!kind || !['news', 'workshop', 'crop', 'livestock'].includes(kind)) return error('Choose news, workshop, crop or livestock');
  await dbConnect();
  const db = collection(kind);
  const data = slug
    ? await db.findOne({ slug })
    : await db
        .find({})
        .project({ slug: 1, status: 1, revision: 1, title: 1 })
        .sort({ updatedAt: -1 })
        .limit(100)
        .toArray();
  return NextResponse.json({ data }, { headers: { 'Cache-Control': 'private, no-store' } });
}
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return error('JSON required', 415);
  const body = await req.json().catch(() => null);
  const parsed = z.union([save, transition]).safeParse(body);
  if (!parsed.success) return error('Check action, revision, source, dates and content fields');
  const c = parsed.data;
  const { kind, slug } = c.action === 'save' ? c.content : c;
  const actor = auth.user.id,
    now = new Date();
  await dbConnect();
  const db = collection(kind);
  await db.createIndex({ slug: 1 }, { unique: true });
  const old = await db.findOne({ slug });
  if ((old?.revision ?? 0) !== c.revision) return error('Reload the latest revision', 409);
  const revision = c.revision + 1;
  const previous = old?.history ?? [];
  let status: string;
  let content;
  if (c.action === 'save' || c.action === 'rollback') {
    if (old?.status === 'published') return error('Archive before replacing published content', 409);
    const version = c.action === 'save' ? c.content : previous[previous.length - 1];
    const valid = draft.safeParse(version);
    if (!valid.success) return error('No valid prior version. Save a freshly checked draft.');
    content = valid.data;
    status = 'draft';
  } else {
    const stages = {
      review: ['draft', 'review'],
      approve: ['review', 'approved'],
      publish: ['approved', 'published'],
      archive: ['published', 'archived']
    };
    const [from, to] = stages[c.action];
    if (!old || old.status !== from) return error('Invalid transition', 409);
    if (c.action === 'approve' && actor === old.writer)
      return error('Another administrator must approve this draft', 403);
    if (kind === 'crop' && c.action === 'approve' && !c.confirmedReview)
      return error('Confirm the agronomist review before approval', 400);
    if (kind === 'livestock' && c.action === 'approve' && !c.confirmedReview)
      return error('Confirm the veterinarian review before approval', 400);
    if (c.action !== 'archive' && !draft.safeParse(old.snapshot).success)
      return error('Content requires a fresh review', 409);
    status = to;
  }
  const audit = [...(old?.audit ?? []), { action: c.action, at: now, actor, revision, ...((kind === 'crop' || kind === 'livestock') && c.action === 'approve' ? { confirmedReview: true } : {}) }];
  const update = content
    ? {
        ...content,
        publishedAt: new Date(content.publishedAt),
        expiresAt: new Date(content.expiresAt),
        snapshot: content,
        writer: actor,
        history: old?.snapshot ? [...previous, old.snapshot].slice(-10) : previous,
        createdAt: old?.createdAt ?? now,
        views: old?.views ?? 0
      }
    : old;
  const record = { ...update, revision, status, audit, updatedAt: now };
  try {
    if (old) {
      const result = await db.replaceOne(
        { _id: old._id, revision: old.revision ?? { $exists: false } },
        record
      );
      if (!result.matchedCount) return error('Reload the latest revision', 409);
    } else await db.insertOne(record);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return error('Reload the latest revision', 409);
    throw e;
  }
  return NextResponse.json({ slug, status, revision });
}
