import { NextRequest, NextResponse } from 'next/server';
import mongoose, { Schema, Model } from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { checkRateLimit } from '@/lib/rateLimit';

interface IContactMessage {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  contactMethod: string;
  createdAt: Date;
}

const contactMessageSchema = new Schema<IContactMessage>({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, trim: true },
  subject: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  contactMethod: { type: String, default: 'email' },
  createdAt: { type: Date, default: Date.now },
});

// Prevent model re-registration during hot reload in development.
// Cast via `unknown` to avoid the TS2590 "union too complex" error from mongoose.models typing.
const ContactMessage: Model<IContactMessage> =
  (mongoose.models as Record<string, unknown>)['ContactMessage']
    ? ((mongoose.models as Record<string, unknown>)['ContactMessage'] as Model<IContactMessage>)
    : mongoose.model<IContactMessage>('ContactMessage', contactMessageSchema, 'contactmessages');

export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 5, windowMs: 60 * 60 * 1000, prefix: 'contact' });
  if (limited) return limited;

  try {
    await dbConnect();

    const body: Record<string, unknown> = await request.json();

    const { name, email, phone, subject, message, contactMethod } = body;

    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { success: false, error: 'Name, email, subject, and message are required.' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email)) || String(email).length > 254) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }

    await ContactMessage.create({
      name: String(name).slice(0, 120),
      email: String(email).slice(0, 254),
      phone: phone ? String(phone).slice(0, 20) : undefined,
      subject: String(subject).slice(0, 200),
      message: String(message).slice(0, 5000),
      contactMethod: ['email', 'phone', 'whatsapp'].includes(String(contactMethod)) ? String(contactMethod) : 'email',
    });

    return NextResponse.json({
      success: true,
      message: 'Message received. Thank you for contacting Kisaan Mela.',
    });
  } catch (error) {
    console.error('Contact API error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to send message' },
      { status: 500 }
    );
  }
}
