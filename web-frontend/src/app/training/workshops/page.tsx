import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { publicContent, workshop } from '@/lib/editorial';
import WorkshopsPageClient from './WorkshopsPageClient';

export const dynamic = 'force-dynamic';
export const metadata = {
  alternates: { canonical: '/training/workshops' },
  title: 'Agricultural workshops and recordings | Kisaan Mela',
};

export default async function WorkshopsPage() {
  try {
    await dbConnect();
    const rows = await mongoose.connection.collection('workshops').find(publicContent())
      .project({ snapshot: 1 }).sort({ date: -1 }).toArray();
    const workshops = rows.flatMap(row => {
      const parsed = workshop.safeParse(row.snapshot);
      return parsed.success ? [parsed.data] : [];
    });
    return <WorkshopsPageClient workshops={workshops} />;
  } catch {
    return <p role="alert" className="p-10">Workshop information is temporarily unavailable.</p>;
  }
}
