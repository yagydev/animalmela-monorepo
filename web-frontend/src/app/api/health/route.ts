import { NextResponse } from 'next/server';
import mongoose from 'mongoose';

async function checkDb(): Promise<{ ok: boolean; latencyMs: number; note?: string }> {
  const t0 = Date.now();
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGODB_URL;
    if (!uri) return { ok: false, latencyMs: 0, note: 'MONGODB_URI not set' };

    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000, connectTimeoutMS: 3000 });
    }
    await mongoose.connection.db!.command({ ping: 1 });
    return { ok: true, latencyMs: Date.now() - t0 };
  } catch (e: any) {
    return { ok: false, latencyMs: Date.now() - t0, note: e?.message ?? 'unknown' };
  }
}

export async function GET() {
  const db = await checkDb();
  const status = db.ok ? 'healthy' : 'degraded';
  const httpStatus = db.ok ? 200 : 503;

  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version ?? '1.0.0',
      checks: {
        db: {
          ok: db.ok,
          latencyMs: db.latencyMs,
          ...(db.note ? { note: db.note } : {}),
        },
        api: { ok: true },
      },
    },
    { status: httpStatus }
  );
}
