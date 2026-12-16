import mongoose from 'mongoose';
import dbConnect from './dbConnect';
import { indiaDay } from './mandi';

export async function countEvent(
  metric: 'matched' | 'unanswered' | 'forecast' | 'rentalSearch' | 'mandiSearch',
) {
  if (!process.env.MONGODB_URI && !process.env.DATABASE_URL && process.env.NODE_ENV !== 'production')
    return;
  try {
    await dbConnect();
    await mongoose.connection
      .collection('service_counts')
      .updateOne({ day: indiaDay(), metric }, { $inc: { count: 1 } }, { upsert: true });
  } catch {
    /* A metrics outage must not prevent service delivery. */
  }
}
